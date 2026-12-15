interface WordmarkProps {
  className?: string;
  onClick?: () => void;
}

export function Wordmark({ className = '', onClick }: WordmarkProps) {
  return (
    <a
      href="#/overview"
      className={`wordmark ${className}`}
      aria-label="Orca Console"
      title="Orca Console"
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        onClick?.();
      }}
    >
      <svg
        className="wordmark__icon"
        viewBox="0 0 24 24"
        aria-hidden="true"
        focusable="false"
      >
        <rect className="wordmark__tile" x="1" y="1" width="22" height="22" rx="5" />
        <path
          className="wordmark__fin"
          d="M8.6 15.1c.5-2.5 1.7-4.4 3.8-5.7-.3 1.6.1 2.9 1.2 3.9-1.4.9-3.1 1.5-5 1.8Z"
        />
        <path
          className="wordmark__wave"
          d="M6.2 17.1c1.3-.7 2.5-.7 3.8 0 1.2.6 2.4.6 3.7 0 1.1-.6 2.2-.6 3.3-.1"
        />
      </svg>
      <span className="wordmark__mark">Orca</span>
      <span className="wordmark__systems">Console</span>
    </a>
  );
}
