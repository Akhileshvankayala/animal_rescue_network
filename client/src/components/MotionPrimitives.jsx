import React, { useRef, useState } from 'react';
import {
  motion,
  useMotionValue,
  useScroll,
  useSpring,
} from 'framer-motion';
import { Check, Loader2 } from 'lucide-react';

export function ScrollScrubBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 26,
    restDelta: 0.001,
  });

  return <motion.div className="scroll-scrub-bar" style={{ scaleX }} />;
}

export function FadeLift({ children, delay = 0, immediate = false, className = '', style = {} }) {
  const target = { opacity: 1, y: 0 };
  return (
    <motion.div
      initial={{ opacity: 0, y: 28 }}
      animate={immediate ? target : undefined}
      whileInView={immediate ? undefined : target}
      viewport={immediate ? undefined : { once: true, amount: 0.2 }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
      style={style}
    >
      {children}
    </motion.div>
  );
}

export function ClipReveal({ children, delay = 0, immediate = false, className = '', style = {} }) {
  const target = { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, y: 0 };
  return (
    <motion.div
      initial={{ clipPath: 'inset(100% 0% 0% 0%)', opacity: 0.2, y: 12 }}
      animate={immediate ? target : undefined}
      whileInView={immediate ? undefined : target}
      viewport={immediate ? undefined : { once: true, amount: 0.2 }}
      transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
      style={style}
    >
      {children}
    </motion.div>
  );
}

export function StaggerList({ children, className = '', style = {} }) {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.15 }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: 0.1,
          },
        },
      }}
      className={className}
      style={style}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className = '', style = {} }) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 24 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] },
        },
      }}
      className={className}
      style={style}
    >
      {children}
    </motion.div>
  );
}

export function MagneticButton({
  children,
  className = 'neo-btn neo-btn-primary',
  onClick,
  type = 'button',
  disabled = false,
  style = {},
}) {
  const ref = useRef(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 260, damping: 18 });
  const springY = useSpring(y, { stiffness: 260, damping: 18 });

  function handleMouseMove(e) {
    if (!ref.current || disabled) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    x.set(dx * 0.22);
    y.set(dy * 0.22);
  }

  function handleMouseLeave() {
    x.set(0);
    y.set(0);
  }

  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={disabled}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ x: springX, y: springY, ...style }}
      whileTap={{ scale: 0.94, x: 2, y: 2 }}
      transition={{ type: 'spring', stiffness: 500, damping: 20 }}
      className={className}
    >
      {children}
    </motion.button>
  );
}

export function StateActionButton({
  idleLabel = 'Send Alert',
  sendingLabel = 'Sending...',
  sentLabel = 'Sent!',
  onAction,
  className = 'neo-btn neo-btn-coral',
  type = 'button',
  disabled = false,
}) {
  const [phase, setPhase] = useState('idle'); // idle | sending | sent

  async function handleClick(e) {
    if (phase === 'sending' || disabled) return;
    if (type !== 'submit' && onAction) {
      setPhase('sending');
      try {
        await onAction(e);
        setPhase('sent');
        setTimeout(() => setPhase('idle'), 1800);
      } catch (_err) {
        setPhase('idle');
      }
    }
  }

  return (
    <motion.button
      type={type}
      disabled={disabled || phase === 'sending'}
      onClick={handleClick}
      whileTap={{ scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 500, damping: 20 }}
      className={className}
    >
      {phase === 'sending' && <Loader2 size={16} className="spin" />}
      {phase === 'sent' && <Check size={16} />}
      <span>
        {phase === 'idle'
          ? idleLabel
          : phase === 'sending'
          ? sendingLabel
          : sentLabel}
      </span>
    </motion.button>
  );
}
