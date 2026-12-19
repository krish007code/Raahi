#!/usr/bin/env bash
# Raahi — Upload training artifacts to S3
#
# Creates a versioned S3 bucket and uploads:
#   - training-data.csv    (24,786 rows of ECMWF vs ERA5 for Zojila Pass)
#   - results/metrics.json (baseline vs AutoGluon RMSE comparison)
#   - results/leaderboard.csv
#   - results/bias_table.json (12x24 correction table deployed in Lambda)
#
# Usage: bash benchmark/upload-to-s3.sh
# Requires: aws CLI configured with valid credentials

set -e

BUCKET="raahi-ml-artifacts-$(aws sts get-caller-identity --query Account --output text)"
REGION="us-east-1"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

echo ""
echo "── Raahi S3 Artifact Upload ─────────────────────────────────"
echo "  Bucket : s3://${BUCKET}"
echo "  Region : ${REGION}"
echo ""

# Create bucket if it doesn't exist
if ! aws s3api head-bucket --bucket "$BUCKET" 2>/dev/null; then
  echo "  Creating bucket..."
  aws s3api create-bucket \
    --bucket "$BUCKET" \
    --region "$REGION" \
    --output text > /dev/null
  # Block all public access
  aws s3api put-public-access-block \
    --bucket "$BUCKET" \
    --public-access-block-configuration \
      "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true"
  echo "  Bucket created."
else
  echo "  Bucket already exists."
fi

# Upload training data
echo ""
echo "  Uploading training-data.csv..."
aws s3 cp \
  "${SCRIPT_DIR}/training-data.csv" \
  "s3://${BUCKET}/zojila-pass/training-data.csv" \
  --metadata "description=ECMWF IFS vs ERA5 hourly pairs for Zojila Pass 2024-2026,rows=24786"

# Upload results
for FILE in metrics.json leaderboard.csv bias_table.json; do
  echo "  Uploading results/${FILE}..."
  aws s3 cp \
    "${SCRIPT_DIR}/results/${FILE}" \
    "s3://${BUCKET}/zojila-pass/results/${FILE}"
done

echo ""
echo "── Upload complete ──────────────────────────────────────────"
echo "  s3://${BUCKET}/zojila-pass/"
echo ""
echo "  Key artifacts:"
aws s3 ls "s3://${BUCKET}/zojila-pass/" --recursive --human-readable | \
  awk '{print "    " $5 "  " $3 "  " $4}'

echo ""
echo "  To view metrics:"
echo "  aws s3 cp s3://${BUCKET}/zojila-pass/results/metrics.json - | python3 -m json.tool"
echo ""
