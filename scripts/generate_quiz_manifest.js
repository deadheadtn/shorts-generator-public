import fs from 'node:fs';
import path from 'node:path';

const themes = [
  { q: "Which eye is the blue eye?", type: "eyes", ans: 1, v: ["amber", "blue", "emerald"] },
  { q: "Which door hides $1,000,000 in gold?", type: "doors", ans: 0, v: ["I", "II", "III"] },
  { q: "Which golden cup has the diamond?", type: "cups", ans: 2, v: ["Chalice A", "Chalice B", "Chalice C"] },
  { q: "Which eye belongs to an AI?", type: "eyes", ans: 0, v: ["amber", "blue", "emerald"] },
  { q: "Which velvet box has the royal ring?", type: "chests", ans: 1, v: ["Ruby Case", "Sapphire Case", "Emerald Case"] },
  { q: "Which door is the safe exit?", type: "doors", ans: 2, v: ["Door I", "Door II", "Door III"] },
  { q: "Which tarot card brings fortune?", type: "tarot", ans: 1, sym: ["☀️", "⭐", "🌙"] },
  { q: "Which eye is the lie detector?", type: "eyes", ans: 2, v: ["amber", "blue", "emerald"] },
  { q: "Which antique safe is unlocked?", type: "chests", ans: 0, v: ["Safe A", "Safe B", "Safe C"] },
  { q: "Which chalice holds the elixir?", type: "cups", ans: 1, v: ["Cup 1", "Cup 2", "Cup 3"] },
  { q: "Which eye is the wolf's eye?", type: "eyes", ans: 0, v: ["amber", "blue", "emerald"] },
  { q: "Which mystical door leads home?", type: "doors", ans: 1, v: ["Portal I", "Portal II", "Portal III"] },
  { q: "Which shell hides the black pearl?", type: "cups", ans: 0, v: ["Shell A", "Shell B", "Shell C"] },
  { q: "Which chest holds the pirate treasure?", type: "chests", ans: 2, v: ["Chest I", "Chest II", "Chest III"] },
  { q: "Which eye can see in the dark?", type: "eyes", ans: 1, v: ["amber", "blue", "emerald"] },
  { q: "Which sacred symbol is ancient?", type: "tarot", ans: 0, sym: ["👁️", "🗝️", "☀️"] },
  { q: "Which door leads to paradise?", type: "doors", ans: 0, v: ["Arch I", "Arch II", "Arch III"] },
  { q: "Which cup holds pure gold liquid?", type: "cups", ans: 2, v: ["Gold A", "Gold B", "Gold C"] },
  { q: "Which eye is the true seer?", type: "eyes", ans: 2, v: ["amber", "blue", "emerald"] },
  { q: "Which safe combination opens?", type: "chests", ans: 1, v: ["Vault 1", "Vault 2", "Vault 3"] },
  { q: "Which celestial card holds light?", type: "tarot", ans: 2, sym: ["🌙", "☀️", "⭐"] },
  { q: "Which eye possesses the instinct?", type: "eyes", ans: 0, v: ["amber", "blue", "emerald"] },
  { q: "Which chamber hides the secret?", type: "doors", ans: 1, v: ["Chamber A", "Chamber B", "Chamber C"] },
  { q: "Which chalice was blessed?", type: "cups", ans: 0, v: ["Chalice 1", "Chalice 2", "Chalice 3"] },
  { q: "Which royal vault is full?", type: "chests", ans: 2, v: ["Vault A", "Vault B", "Vault C"] },
  { q: "Which eye is the master artist?", type: "eyes", ans: 1, v: ["amber", "blue", "emerald"] },
  { q: "Which door avoids the trap?", type: "doors", ans: 2, v: ["Gate I", "Gate II", "Gate III"] },
  { q: "Which crystal cup resonates?", type: "cups", ans: 1, v: ["Crystal A", "Crystal B", "Crystal C"] },
  { q: "Which ancient seal holds power?", type: "tarot", ans: 0, sym: ["🗝️", "🌙", "⭐"] },
  { q: "Which eye detects deception?", type: "eyes", ans: 0, v: ["amber", "blue", "emerald"] },
  { q: "Which jewel box has the emerald?", type: "chests", ans: 1, v: ["Box A", "Box B", "Box C"] },
  { q: "Which path door opens to light?", type: "doors", ans: 0, v: ["Path I", "Path II", "Path III"] },
  { q: "Which golden cup is authentic?", type: "cups", ans: 2, v: ["Goblet 1", "Goblet 2", "Goblet 3"] },
  { q: "Which eye is 100% human?", type: "eyes", ans: 1, v: ["amber", "blue", "emerald"] },
  { q: "Which mystical key opens all?", type: "tarot", ans: 2, sym: ["☀️", "👁️", "🗝️"] },
  { q: "Which forbidden door is safe?", type: "doors", ans: 1, v: ["Door A", "Door B", "Door C"] },
  { q: "Which goblet holds the potion?", type: "cups", ans: 0, v: ["Potion 1", "Potion 2", "Potion 3"] },
  { q: "Which lock box has the master key?", type: "chests", ans: 0, v: ["Case I", "Case II", "Case III"] },
  { q: "Which eye has photographic memory?", type: "eyes", ans: 2, v: ["amber", "blue", "emerald"] },
  { q: "Which celestial gate is open?", type: "doors", ans: 2, v: ["Gate A", "Gate B", "Gate C"] },
  { q: "Which royal cup has the ruby?", type: "cups", ans: 1, v: ["Cup A", "Cup B", "Cup C"] },
  { q: "Which intuition card is blessed?", type: "tarot", ans: 1, sym: ["⭐", "☀️", "🌙"] },
  { q: "Which eye is the hypnotist?", type: "eyes", ans: 0, v: ["amber", "blue", "emerald"] },
  { q: "Which secret safe has the diamond?", type: "chests", ans: 2, v: ["Safe 1", "Safe 2", "Safe 3"] },
  { q: "Which portal leads to safety?", type: "doors", ans: 0, v: ["Portal A", "Portal B", "Portal C"] },
  { q: "Which ancient cup contains life?", type: "cups", ans: 2, v: ["Cup I", "Cup II", "Cup III"] },
  { q: "Which eye can read minds?", type: "eyes", ans: 1, v: ["amber", "blue", "emerald"] },
  { q: "Which fortune card tells truth?", type: "tarot", ans: 0, sym: ["👁️", "⭐", "☀️"] },
  { q: "Which vault door is unbolted?", type: "doors", ans: 1, v: ["Vault I", "Vault II", "Vault III"] },
  { q: "Which eye is the intuition test winner?", type: "eyes", ans: 2, v: ["amber", "blue", "emerald"] }
];

const letters = ["A", "B", "C"];

const manifest = themes.map((t, idx) => {
  const id = idx + 1;
  const correctLetter = letters[t.ans];
  const options = letters.map((l, lIdx) => {
    const opt = {
      label: l,
      text: `Option ${l}`
    };
    if (t.v) opt.variant = t.v[lIdx];
    if (t.sym) opt.symbol = t.sym[lIdx];
    return opt;
  });

  return {
    id,
    title: `${t.q} 🧠 Intuition Test #shorts`,
    archetype: "intuition_test",
    hook_text: `${t.q} Trust your first instinct! 🧠`,
    question: t.q,
    sub_text: "TRUST YOUR FIRST INSTINCT • DECIDE NOW",
    options_type: t.type,
    correct_index: t.ans,
    options,
    duration: 5.0,
    color_palette: {
      bg_top: "#E8DFC5",
      bg_bottom: "#D5C8A3",
      accent: "#2E7D32",
      text: "#2C2A29"
    },
    quiz: {
      title: "THE INTUITION TEST",
      question: t.q,
      reveal_second: 3.8,
      correct_option: correctLetter
    },
    description: `${t.q} Trust your gut feeling!\n\nDid your intuition get it right? Comment below! 👇\n👉 Subscribe for daily IQ intuition & psychology challenges!`,
    tags: [
      "intuition test",
      "intuition",
      "psychology",
      "quiz",
      "iq test",
      "brain teaser",
      "shorts",
      "viral",
      "challenge",
      "mind games"
    ],
    poll_comment: `Be honest: Did your intuition get it right? Comment below! 👇\n🅰️ Option A\n🅱️ Option B\n🅲 Option C`
  };
});

fs.writeFileSync('quiz_manifest.json', JSON.stringify(manifest, null, 2));
console.log(`Successfully generated quiz_manifest.json with ${manifest.length} automated variations.`);
