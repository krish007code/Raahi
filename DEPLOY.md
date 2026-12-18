# Deploy Raahi

Two pieces: the **Lambda** (backend, Bedrock) and **Amplify Hosting** (frontend, auto-deploy on push). Do the Lambda first so you have the Function URL to feed into Amplify.

**Prereqs:** AWS account with Bedrock **Nova Lite** (`amazon.nova-lite-v1:0`) access enabled, AWS CLI logged in (`aws sts get-caller-identity` works), a GitHub repo.

---

## 1. Deploy the advisory Lambda

### 1a. Create the function (Node 20)

```bash
cd lambda/generatePlan
npm ci --omit=dev
zip -r ../generatePlan.zip index.mjs package.json node_modules
```

```bash
# IAM role (once)
aws iam create-role --role-name raahi-generatePlan-role \
  --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}'

aws iam attach-role-policy --role-name raahi-generatePlan-role \
  --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole

aws iam put-role-policy --role-name raahi-generatePlan-role \
  --policy-name bedrock-invoke \
  --policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"bedrock:InvokeModel","Resource":"arn:aws:bedrock:*::foundation-model/amazon.nova-lite-v1:0"}]}'

# Lambda function
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
aws lambda create-function \
  --function-name raahi-generatePlan \
  --runtime nodejs20.x \
  --handler index.handler \
  --timeout 20 \
  --memory-size 256 \
  --role arn:aws:iam::$ACCOUNT:role/raahi-generatePlan-role \
  --zip-file fileb://../generatePlan.zip \
  --region us-east-1
```

### 1b. Expose via API Gateway (HTTP API)

```bash
aws apigatewayv2 create-api --name raahi-plan-api --protocol-type HTTP \
  --target "arn:aws:lambda:us-east-1:$ACCOUNT:function:raahi-generatePlan" \
  --cors-configuration AllowOrigins="*",AllowMethods="POST,OPTIONS",AllowHeaders="content-type" \
  --region us-east-1

# Grant API Gateway permission to invoke the Lambda (replace <ApiId> from output above)
aws lambda add-permission --function-name raahi-generatePlan \
  --statement-id apigw-raahi-plan-api --action lambda:InvokeFunction \
  --principal apigateway.amazonaws.com \
  --source-arn "arn:aws:execute-api:us-east-1:$ACCOUNT:<ApiId>/*/*" \
  --region us-east-1
```

The API endpoint (shown in the create-api output) is your `VITE_PLAN_URL`.

### 1c. Smoke-test

```bash
curl -s -X POST "<VITE_PLAN_URL>" -H "Content-Type: application/json" -d '{
  "route":"Zojila Pass","vehicleType":"Car","windowStart":"08:00","windowEnd":"12:00",
  "hourly":[{"hour":9,"tempC":-8,"snowfall":3,"windspeed":55,"score":"hold"}]
}'
# expect: {"plan":{...},"source":"ai"}
```

To redeploy after a code change:
```bash
aws lambda update-function-code --function-name raahi-generatePlan \
  --zip-file fileb://../generatePlan.zip --region us-east-1
```

---

## 2. Amplify Hosting

1. Push the repo to GitHub.
2. AWS Console → **Amplify** → **New app → Host web app** → **GitHub** → authorize → pick the `Raahi` repo and `main` branch.
3. Amplify auto-detects `amplify.yml` (app root `web/`, build `npm run build`, artifacts `dist`). Accept it.
4. **Environment variables** → add `VITE_PLAN_URL = <API endpoint from step 1b>`.
5. Save and deploy. Every `git push` to `main` now auto-deploys.

---

## Notes

- If Bedrock is throttled or unavailable, the Lambda returns a deterministic fallback advisory (`source: "fallback"`) — the UI never shows a blank screen.
- `web/.env.local` (gitignored) is for local dev only; production uses the Amplify env var.

---

## 3. Vehicle beacon — `trackLocation` (Phase 5+)

Stores the latest GPS fix + triage data per stranded vehicle. Off by default until `VITE_TRACK_URL` is set.

### 3a. DynamoDB table

```bash
aws dynamodb create-table --table-name raahi-track-location \
  --attribute-definitions AttributeName=sessionId,AttributeType=S \
  --key-schema AttributeName=sessionId,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST --region us-east-1

aws dynamodb update-time-to-live --table-name raahi-track-location \
  --time-to-live-specification Enabled=true,AttributeName=expiresAt \
  --region us-east-1
```

### 3b. Lambda

```bash
cd lambda/trackLocation && npm install --omit=dev && zip -r ../trackLocation.zip . && cd ..

aws iam create-role --role-name raahi-trackLocation-role \
  --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}'
aws iam attach-role-policy --role-name raahi-trackLocation-role \
  --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
aws iam put-role-policy --role-name raahi-trackLocation-role --policy-name table-rw \
  --policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":["dynamodb:PutItem","dynamodb:GetItem","dynamodb:DeleteItem","dynamodb:Scan"],"Resource":"arn:aws:dynamodb:us-east-1:*:table/raahi-track-location"}]}'

ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
aws lambda create-function --function-name raahi-trackLocation \
  --runtime nodejs20.x --handler index.handler --zip-file fileb://trackLocation.zip \
  --role arn:aws:iam::$ACCOUNT:role/raahi-trackLocation-role \
  --environment Variables="{TRACK_TABLE=raahi-track-location,TRACK_TTL_SECONDS=21600}" \
  --region us-east-1

aws lambda create-function-url-config --function-name raahi-trackLocation \
  --auth-type NONE \
  --region us-east-1
# Do NOT enable CORS on the Function URL config — index.mjs already sends
# the correct CORS headers on every response. Enabling it on the Function URL
# as well causes duplicate Access-Control-Allow-Origin headers which browsers
# reject with a CORS error.
aws lambda add-permission --function-name raahi-trackLocation \
  --statement-id public-url --action lambda:InvokeFunctionUrl \
  --principal "*" --function-url-auth-type NONE --region us-east-1
aws lambda get-function-url-config --function-name raahi-trackLocation \
  --region us-east-1 --query FunctionUrl --output text
```

Set the output URL as `VITE_TRACK_URL` in Amplify.
