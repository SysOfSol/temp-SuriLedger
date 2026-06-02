import { motion } from "framer-motion";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

interface WidgetContainerProps {
  widgetId: string;
  isActive: boolean;
  isMobile: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}

export function WidgetContainer({
  widgetId,
  isActive,
  isMobile,
  onClick,
  children,
  className,
}: WidgetContainerProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Maintain focus integrity when widget becomes active
  useEffect(() => {
    if (isActive && !isMobile && containerRef.current) {
      containerRef.current.focus();
    }
  }, [isActive, isMobile]);

  // On mobile, we don't use layout animations to prevent jarring UX
  if (isMobile) {
    return (
      <div onClick={onClick} className={cn("w-full transition-all cursor-pointer", className)}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      ref={containerRef}
      layout
      layoutId={`widget-${widgetId}`}
      onClick={onClick}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      className={cn(
        "cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-2xl transition-shadow",
        isActive ? "shadow-lg" : "shadow-sm hover:shadow-md",
        className
      )}
      transition={{
        type: "spring",
        stiffness: 300,
        damping: 30,
      }}
    >
      {children}
    </motion.div>
  );
}
