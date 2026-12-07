import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUp, ArrowUpRight } from "lucide-react";
import FacebookIcon from "../icons/FacebookIcon";
import LinkedinIcon from "../icons/LinkedinIcon";
import TwitterIcon from "../icons/TwitterIcon";
import YoutubeIcon from "../icons/YoutubeIcon";
import "./footer.css";

const LOGO_SRC = "/images/logo.png";

// [label, href]  — put real links here whenever the pages exist
export const FOOTER_COLS = {
  Product: [
    ["AI Chat", "/ai-chat"],
    ["AI Recruiter", "#"],
    ["AI Voice", "/ai-voice"],
    ["AI Solutions", "#"],
    ["Integrations", "#"],
  ],
  Company: [
    ["About", "#"],
    ["Careers", "#"],
    ["Blog", "#"],
    ["Contact", "#"],
  ],
  Resources: [
    ["Help Center", "#"],
    ["Documentation", "#"],
    ["Case Studies", "#"],
    ["Pricing", "/ai-voice"],
  ],
};

const SOCIALS = [
  {
    name: "LinkedIn",
    Icon: LinkedinIcon,
    url: "https://www.linkedin.com/in/your-profile",
  },
  {
    name: "Facebook",
    Icon: FacebookIcon,
    url: "",
  },
  {
    name: "X (Twitter)",
    Icon: TwitterIcon,
    url: "https://x.com/your-profile",
  },
  {
    name: "YouTube",
    Icon: YoutubeIcon,
    url: "https://www.youtube.com/@your-channel",
  },
];

const DEFAULT_TAGLINE = (
  <>
    AI agents for modern businesses. <b>Automate.</b> <b>Engage.</b> <b>Grow.</b>
  </>
);

function Footer({
  columns = FOOTER_COLS,
  tagline = DEFAULT_TAGLINE,
  cta = { label: "Explore AI Voice", href: "/ai-voice" },
  copyright = "© 2026 Fexa Agent. All rights reserved.",
}) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return setSeen(true);
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <footer ref={ref} className={`ft ${seen ? "ft-in" : ""}`}>
      <div className="ft-card">
        <span className="ft-glow ft-glow-a" />
        <span className="ft-glow ft-glow-b" />
        <span className="ft-dots" />

        {/* ---------- main ---------- */}
        <div className="ft-main">
          <div className="ft-brand">
            <a href="/" aria-label="Fexa Agents home" className="ft-logo">
              <img src={LOGO_SRC} alt="Fexa Agents" draggable="false" />
            </a>

            <p className="ft-tag">{tagline}</p>

            <a href={cta.href} className="ft-cta">
              <span>{cta.label}</span>
              <i>
                <ArrowRight size={16} />
              </i>
            </a>

            <div className="ft-socials">
  {SOCIALS.map(({ name, Icon, url }) => (
    <a
      key={name}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={name}
      title={name}
      className="ft-social"
    >
      <Icon size={17} />
    </a>
  ))}
</div>
          </div>

          {Object.entries(columns).map(([col, links]) => (
            <nav key={col} className="ft-col" aria-label={col}>
              <h4>{col}</h4>
              <ul>
                {links.map(([label, href]) => (
                  <li key={label}>
                    <a href={href}>
                      <span>{label}</span>
                      <ArrowUpRight size={13} />
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        {/* ---------- bottom bar ---------- */}
        <div className="ft-bottom">
          <p>{copyright}</p>

          <div className="ft-legal">
            <a href="#">Privacy Policy</a>
            <a href="#">Terms of Service</a>
            <a href="#">Cookies</a>
          </div>

          <button
            type="button"
            className="ft-top"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            aria-label="Back to top"
          >
            Back to top
            <i>
              <ArrowUp size={14} />
            </i>
          </button>
        </div>

        {/* giant watermark */}
        <div className="ft-mark" aria-hidden="true">
          Fexa Agents
        </div>
      </div>
    </footer>
  );
}

export default Footer;
