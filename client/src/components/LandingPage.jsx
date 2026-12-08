import React, { useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import {
  Activity,
  Ambulance,
  ArrowRight,
  Building2,
  CheckCircle2,
  HeartPulse,
  MapPin,
  PawPrint,
  Radio,
  ShieldCheck,
  Siren,
  Users,
} from 'lucide-react';
import {
  ClipReveal,
  FadeLift,
  MagneticButton,
  ScrollScrubBar,
  StaggerItem,
  StaggerList,
} from './MotionPrimitives.jsx';
import CitizenReportCard from './CitizenReportCard.jsx';

const PIN_STAGES = [
  {
    step: '01',
    role: 'Volunteer',
    title: 'Report an injured animal in one tap',
    desc: 'New volunteers complete a quick emergency first-aid training video first. Once unlocked, they report accidents with exact GPS coordinates.',
    badge: 'BROADCASTING TO ALL VOLUNTEERS',
    accent: '#ff5c35',
  },
  {
    step: '02',
    role: 'Volunteer Network',
    title: 'Nearby volunteers accept & respond',
    desc: 'Every volunteer receives the live alert. The moment one accepts, everyone sees: "Rohan has accepted this request and is on the way."',
    badge: 'VOLUNTEER EN ROUTE',
    accent: '#fbbf24',
  },
  {
    step: '03',
    role: 'Admin → Organization',
    title: 'Admin dispatches rescue transport',
    desc: 'Command Admin assigns an Organization Member to carry the animal, while tracking live NEO-6M / SIM800L collar coordinates on the map.',
    badge: 'ORG MEMBER DISPATCHED',
    accent: '#38bdf8',
  },
  {
    step: '04',
    role: 'Veterinary Hospital',
    title: 'Hospital prepares the emergency bay',
    desc: 'The Organization Member selects the destination Veterinary Hospital. The hospital prepares immediately—or records if the animal was lost in transit.',
    badge: 'VET BAY READY',
    accent: '#10b981',
  },
];

export default function LandingPage({ onOpenAuth, onOpenTracker, gpsActive = false }) {
  const heroRef = useRef(null);
  const pinRef = useRef(null);
  const [activePinIndex, setActivePinIndex] = useState(0);

  // Parallax for hero floating layers
  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const ySlow = useTransform(heroScroll, [0, 1], [0, 60]);
  const yFast = useTransform(heroScroll, [0, 1], [0, -90]);
  const scrubRotate = useTransform(heroScroll, [0, 1], [0, 180]);

  // Pin + Transform scroll listener
  const { scrollYProgress: pinScroll } = useScroll({
    target: pinRef,
    offset: ['start start', 'end end'],
  });
  const scrubWidth = useTransform(pinScroll, [0, 1], ['25%', '100%']);

  React.useEffect(() => {
    return pinScroll.on('change', (v) => {
      const idx = Math.min(3, Math.floor(v * 4));
      setActivePinIndex(idx);
    });
  }, [pinScroll]);

  const currentStage = PIN_STAGES[activePinIndex];

  return (
    <div style={{ background: 'var(--cream)', color: 'var(--ink)' }}>
      <ScrollScrubBar />

      {/* Top Navigation */}
      <nav className="site-nav">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              background: 'var(--mint)',
              border: '2px solid var(--ink)',
              display: 'grid',
              placeItems: 'center',
              boxShadow: '2px 2px 0 var(--ink)',
            }}
          >
            <PawPrint size={20} />
          </div>
          <div>
            <div className="font-display" style={{ fontWeight: 700, fontSize: '1.1rem', lineHeight: 1.1 }}>
              Animal Rescue
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
              Animal Rescue Network
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
          <a
            href="#report"
            className="text-shift-underline"
            style={{ textDecoration: 'none', color: 'var(--coral)', fontSize: '0.9rem', fontWeight: 700 }}
          >
            Report Injured Animal
          </a>
          <a
            href="#workflow"
            className="text-shift-underline"
            style={{ textDecoration: 'none', color: 'var(--ink)', fontSize: '0.9rem', fontWeight: 600 }}
          >
            How it works
          </a>
          <a
            href="#roles"
            className="text-shift-underline"
            style={{ textDecoration: 'none', color: 'var(--ink)', fontSize: '0.9rem', fontWeight: 600 }}
          >
            4 Portals
          </a>
          {gpsActive ? (
            <button
              type="button"
              onClick={onOpenTracker}
              className="text-shift-link"
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--ink)',
                fontSize: '0.9rem',
              }}
            >
              Live GPS Collar <ArrowRight size={15} className="shift-arrow" />
            </button>
          ) : (
            <span className="neo-pill" style={{ background: '#e5e7eb', color: '#374151' }}>
              GPS Collar: Offline
            </span>
          )}
          <MagneticButton onClick={() => onOpenAuth('login')} className="neo-btn neo-btn-primary">
            Sign In / Portal <ArrowRight size={16} />
          </MagneticButton>
        </div>
      </nav>

      {/* HERO SECTION WITH PARALLAX + CLIP REVEAL + MAGNETIC CTA */}
      <section
        ref={heroRef}
        style={{
          maxWidth: '1200px',
          margin: '0 auto',
          padding: '64px 28px 80px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '40px',
          alignItems: 'center',
        }}
      >
        <div>
          <FadeLift>
            <span className="neo-pill" style={{ background: 'var(--mint-soft)', marginBottom: '18px' }}>
              <Radio size={14} /> Real-Time Emergency &amp; GPS Collar Network
            </span>
          </FadeLift>

          <ClipReveal delay={0.08}>
            <h1
              className="font-display"
              style={{
                fontSize: 'clamp(2.5rem, 5vw, 4.1rem)',
                lineHeight: 1.03,
                letterSpacing: '-0.03em',
                marginBottom: '20px',
              }}
            >
              Every second counts when an animal{' '}
              <span className="font-serif-accent" style={{ color: 'var(--coral)', fontWeight: 400 }}>
                needs rescue.
              </span>
            </h1>
          </ClipReveal>

          <FadeLift delay={0.18}>
            <p
              style={{
                fontSize: '1.1rem',
                color: 'var(--ink-muted)',
                maxWidth: '520px',
                marginBottom: '28px',
              }}
            >
              <strong>Animal Rescue Network</strong> connects trained volunteers, command admins,
              rescue transport teams, veterinary hospitals, and live ESP32 NEO-6M GPS neck tags in
              one unified real-time platform.
            </p>
          </FadeLift>

          <FadeLift delay={0.26}>
            <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', alignItems: 'center' }}>
              <a href="#report" className="neo-btn neo-btn-coral">
                <Siren size={17} /> Report Injured Animal (No Login)
              </a>
              <MagneticButton onClick={() => onOpenAuth('login')} className="neo-btn neo-btn-primary">
                Launch Rescue Portal <ArrowRight size={17} />
              </MagneticButton>
              {gpsActive ? (
                <MagneticButton onClick={onOpenTracker} className="neo-btn neo-btn-amber">
                  <MapPin size={17} /> Open GPS Neck-Tag Map
                </MagneticButton>
              ) : (
                <span className="neo-pill" style={{ background: '#e5e7eb', color: '#374151', padding: '10px 14px' }}>
                  <MapPin size={15} /> GPS Neck-Tag Map · Offline
                </span>
              )}
            </div>
          </FadeLift>
        </div>

        {/* Parallax Visual Stack + Image Zoom */}
        <div style={{ position: 'relative', minHeight: '420px' }}>
          <motion.div style={{ y: ySlow }} className="neo-card zoom-frame">
            <div
              className="zoom-inner"
              style={{
                padding: '28px',
                background: 'linear-gradient(135deg, #fffdf9 0%, #e8f8f0 100%)',
                minHeight: '340px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="neo-pill" style={{ background: 'var(--mint-soft)', color: '#065f46' }}>
                  <Siren size={14} /> REAL-TIME RESCUE NETWORK
                </span>
                <motion.div
                  style={{ rotate: scrubRotate }}
                  title="Scrubbed by scroll"
                >
                  <Activity size={22} color="#10b981" />
                </motion.div>
              </div>

              <div style={{ margin: '24px 0' }}>
                <div className="font-display" style={{ fontSize: '1.5rem', fontWeight: 700 }}>
                  Coordinated Emergency Response
                </div>
                <p style={{ color: 'var(--ink-muted)', fontSize: '0.92rem', marginTop: '6px' }}>
                  Volunteers report accidents with live coordinates, Admin dispatches Organization
                  transport, and Veterinary Hospitals prepare emergency bays in real time.
                </p>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <span className="status-badge status-HOSPITAL_READY">MongoDB Connected</span>
                <span className="neo-pill">
                  GPS Collar: {gpsActive ? 'Online' : 'Offline'}
                </span>
              </div>
            </div>
          </motion.div>

          {/* Faster Parallax Floating Card */}
          <motion.div
            style={{
              y: yFast,
              position: 'absolute',
              bottom: '-18px',
              right: '16px',
              maxWidth: '270px',
              padding: '14px 16px',
              background: 'var(--amber)',
            }}
            className="neo-card"
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '0.85rem' }}>
              <CheckCircle2 size={17} /> First-Aid Video Verified
            </div>
            <div style={{ fontSize: '0.78rem', marginTop: '4px' }}>
              Every new volunteer completes emergency first-aid training before unlocking alerts.
            </div>
          </motion.div>
        </div>
      </section>

      {/* CITIZEN REPORT SECTION (NO LOGIN REQUIRED) */}
      <section
        id="report"
        style={{
          maxWidth: '1200px',
          margin: '0 auto',
          padding: '20px 28px 64px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '32px',
          alignItems: 'center',
        }}
      >
        <FadeLift>
          <div>
            <span className="neo-pill" style={{ background: '#fee2e2', color: '#991b1b', marginBottom: '12px' }}>
              <Siren size={14} /> Citizen Emergency Report · No Login
            </span>
            <h2 className="font-display" style={{ fontSize: 'clamp(1.9rem, 3.2vw, 2.6rem)', lineHeight: 1.1, marginBottom: '14px' }}>
              Spot an injured animal? Report it in seconds.
            </h2>
            <p style={{ color: 'var(--ink-muted)', fontSize: '1rem', lineHeight: 1.6 }}>
              Citizens do not need an account. Enter the location (or tap GPS) and your phone
              number—an instant emergency alert is broadcast to every Volunteer and Organization
              Member.
            </p>
          </div>
        </FadeLift>

        <FadeLift delay={0.1}>
          <CitizenReportCard />
        </FadeLift>
      </section>

      {/* PIN + TRANSFORM SECTION */}
      <section id="workflow" ref={pinRef} className="pin-section-wrapper">
        <div className="pin-sticky-box">
          <div>
            <span className="neo-pill" style={{ background: 'var(--amber)', marginBottom: '12px' }}>
              Scroll-Pinned Workflow
            </span>
            <h2
              className="font-display"
              style={{ fontSize: 'clamp(1.9rem, 3.4vw, 2.8rem)', lineHeight: 1.1, marginBottom: '16px' }}
            >
              From street alert to{' '}
              <span className="font-serif-accent" style={{ color: 'var(--mint)' }}>
                hospital recovery.
              </span>
            </h2>
            <p style={{ color: 'var(--ink-muted)', marginBottom: '22px' }}>
              Keep scrolling—this stage transforms through all four real-time handoffs in the
              Animal Rescue Network.
            </p>

            {/* Scrub Progress Bar */}
            <div
              style={{
                height: '12px',
                borderRadius: '999px',
                border: '2px solid var(--ink)',
                background: 'var(--surface)',
                overflow: 'hidden',
                marginBottom: '18px',
              }}
            >
              <motion.div
                style={{
                  width: scrubWidth,
                  height: '100%',
                  background: 'var(--mint)',
                }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
              {PIN_STAGES.map((st, idx) => (
                <button
                  key={st.step}
                  type="button"
                  onClick={() => setActivePinIndex(idx)}
                  className="neo-btn"
                  style={{
                    padding: '8px',
                    fontSize: '0.78rem',
                    background: idx === activePinIndex ? st.accent : 'var(--surface)',
                    color: idx === activePinIndex && st.accent === '#ff5c35' ? '#fff' : 'var(--ink)',
                  }}
                >
                  {st.step}
                </button>
              ))}
            </div>
          </div>

          <motion.div
            key={currentStage.step}
            initial={{ opacity: 0.35, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="neo-card"
            style={{ padding: '32px', background: 'var(--surface)' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
              <span
                className="neo-pill"
                style={{ background: currentStage.accent, color: currentStage.accent === '#ff5c35' ? '#fff' : '#111315' }}
              >
                STEP {currentStage.step} · {currentStage.role}
              </span>
              <span style={{ fontFamily: 'monospace', fontSize: '0.78rem', fontWeight: 700 }}>
                {currentStage.badge}
              </span>
            </div>
            <h3 className="font-display" style={{ fontSize: '1.75rem', marginBottom: '12px' }}>
              {currentStage.title}
            </h3>
            <p style={{ color: 'var(--ink-muted)', fontSize: '1rem', lineHeight: 1.6 }}>
              {currentStage.desc}
            </p>
          </motion.div>
        </div>
      </section>

      {/* STAGGERED 4 ROLE PORTALS */}
      <section id="roles" style={{ maxWidth: '1200px', margin: '0 auto', padding: '72px 28px 96px' }}>
        <FadeLift>
          <div style={{ textAlign: 'center', maxWidth: '680px', margin: '0 auto 44px' }}>
            <span className="neo-pill" style={{ background: 'var(--mint-soft)', marginBottom: '12px' }}>
              Four Dedicated Logins
            </span>
            <h2 className="font-display" style={{ fontSize: 'clamp(2rem, 3.6vw, 3rem)', lineHeight: 1.1 }}>
              Built for every responder in the chain
            </h2>
          </div>
        </FadeLift>

        <StaggerList
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
            gap: '22px',
          }}
        >
          {[
            {
              role: 'volunteer',
              title: 'Volunteer',
              icon: <Users size={22} />,
              color: '#ffedd5',
              desc: 'New volunteers watch the First-Aid Training Video first. Report accidents with live GPS & accept nearby alerts.',
            },
            {
              role: 'admin',
              title: 'Admin',
              icon: <ShieldCheck size={22} />,
              color: '#d1fae5',
              desc: 'Oversee all active incidents, dispatch Organization Members to rescue scenes, and monitor live GPS neck tags.',
            },
            {
              role: 'organization',
              title: 'Organization Member',
              icon: <Ambulance size={22} />,
              color: '#e0f2fe',
              desc: 'Pick up injured animals, choose the destination Veterinary Hospital, or report if an animal died during rescue.',
            },
            {
              role: 'hospital',
              title: 'Veterinary Hospital',
              icon: <Building2 size={22} />,
              color: '#ede9fe',
              desc: 'Receive instant incoming animal alerts when an Organization Member selects your hospital so doctors prepare.',
            },
          ].map((item) => (
            <StaggerItem key={item.role}>
              <div
                className="neo-card"
                style={{
                  padding: '24px',
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '18px',
                }}
              >
                <div>
                  <div
                    style={{
                      width: 46,
                      height: 46,
                      borderRadius: 12,
                      background: item.color,
                      border: '2px solid var(--ink)',
                      display: 'grid',
                      placeItems: 'center',
                      marginBottom: '14px',
                    }}
                  >
                    {item.icon}
                  </div>
                  <h3 className="font-display" style={{ fontSize: '1.3rem', marginBottom: '8px' }}>
                    {item.title}
                  </h3>
                  <p style={{ color: 'var(--ink-muted)', fontSize: '0.92rem' }}>{item.desc}</p>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenAuth('login', item.role)}
                  className="text-shift-link"
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--ink)',
                    fontSize: '0.9rem',
                    padding: 0,
                  }}
                >
                  Open {item.title} Login <ArrowRight size={15} className="shift-arrow" />
                </button>
              </div>
            </StaggerItem>
          ))}
        </StaggerList>
      </section>

      <footer
        style={{
          borderTop: '2px solid var(--ink)',
          background: 'var(--cream-2)',
          padding: '24px 28px',
          textAlign: 'center',
          fontSize: '0.88rem',
          fontWeight: 600,
        }}
      >
        <HeartPulse size={16} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
        Animal Rescue Network — Real-Time Emergency Dispatch &amp; NEO-6M GPS Tracking
      </footer>
    </div>
  );
}
