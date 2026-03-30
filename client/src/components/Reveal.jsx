import { useInView } from "../hooks/useInView.js";

/**
 * Wraps children and adds reveal animation when scrolled into view.
 * @param {{ children: React.ReactNode, className?: string, as?: keyof JSX.IntrinsicElements }} props
 */
export default function Reveal({ children, className = "", as: Component = "div" }) {
  const { ref, inView } = useInView();

  return (
    <Component
      ref={ref}
      className={`reveal ${inView ? "reveal-in" : ""} ${className}`.trim()}
    >
      {children}
    </Component>
  );
}
