import "./loading-cuboid.css";

type Props = {
  current: string;
  next?: string;
  duration: number;
  onTurn: () => void;
};

export function LoadingCuboid({ current, next, duration, onTurn }: Props) {
  return (
    <div className="loading-cuboid font-display text-ink" aria-hidden="true">
      <div
        className={next ? "loading-cuboid-drum loading-cuboid-turn" : "loading-cuboid-drum"}
        style={{ animationDuration: `${duration}ms` }}
        onAnimationEnd={onTurn}
      >
        <span className="loading-cuboid-face loading-cuboid-front">{current}</span>
        {next && <span className="loading-cuboid-face loading-cuboid-top">{next}</span>}
      </div>
    </div>
  );
}
