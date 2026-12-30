import { motion } from "motion/react";

/** Fades and lifts content into place the first time it scrolls into view. */
export function Reveal({ delay = 0, y = 24, ...rest }) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.7, delay, ease: [0.25, 0.1, 0.25, 1] }}
      {...rest}
    />
  );
}
