import React from "react";
import Footer from "../../sections/Footer";

// Same premium footer as the main site, with AI Voice wording.
const VOICE_COLS = {
  Product: [
    ["AI Voice", "/ai-voice"],
    ["AI Chat", "/ai-chat"],
    ["Integrations", "#"],
    ["Pricing", "/ai-voice"],
  ],
  Company: [
    ["About", "#"],
    ["Contact", "#"],
    ["Careers", "#"],
  ],
  Resources: [
    ["Documentation", "#"],
    ["Help Center", "#"],
    ["Blog", "#"],
  ],
};

const VoiceFooter = () => (
  <Footer
    columns={VOICE_COLS}
    tagline={
      <>
        Intelligent <b>AI voice agents</b> for modern businesses.
      </>
    }
    cta={{ label: "Contact Us", href: "#" }}
    copyright="© 2026 Fexa AI. All rights reserved."
  />
);

export default VoiceFooter;
