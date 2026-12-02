// Flag data for flag_quiz and spot_the_fake_flag. `draw` names must exist in src/flag_drawings.js.
// `confusable` = countries whose flags viewers mix this one up with (used as answer distractors;
// distractors are only text, so they may be countries we cannot draw).
export const FLAG_COUNTRIES = [
  { name: 'Germany', emoji: '🇩🇪', family: 'horizontal', confusable: ['Belgium', 'Austria', 'Hungary'] },
  { name: 'France', emoji: '🇫🇷', family: 'vertical', confusable: ['Netherlands', 'Russia', 'Luxembourg'] },
  { name: 'Italy', emoji: '🇮🇹', family: 'vertical', confusable: ['Mexico', 'Ireland', 'Hungary'] },
  { name: 'Japan', emoji: '🇯🇵', family: 'disc', confusable: ['Bangladesh', 'South Korea', 'Palau'] },
  { name: 'Spain', emoji: '🇪🇸', family: 'horizontal', confusable: ['Portugal', 'Colombia', 'Andorra'] },
  { name: 'Poland', emoji: '🇵🇱', family: 'horizontal', confusable: ['Indonesia', 'Monaco', 'Singapore'] },
  { name: 'Argentina', emoji: '🇦🇷', family: 'horizontal', confusable: ['Uruguay', 'Honduras', 'El Salvador'] },
  { name: 'Sweden', emoji: '🇸🇪', family: 'nordic', confusable: ['Norway', 'Finland', 'Denmark', 'Iceland'] },
  { name: 'Norway', emoji: '🇳🇴', family: 'nordic', confusable: ['Iceland', 'Denmark', 'Sweden', 'Finland'] },
  { name: 'Finland', emoji: '🇫🇮', family: 'nordic', confusable: ['Sweden', 'Iceland', 'Norway', 'Denmark'] },
  { name: 'Denmark', emoji: '🇩🇰', family: 'nordic', confusable: ['Norway', 'Switzerland', 'Sweden', 'Finland'] },
  { name: 'Belgium', emoji: '🇧🇪', family: 'vertical', confusable: ['Germany', 'Romania', 'Chad'] },
  { name: 'Netherlands', emoji: '🇳🇱', family: 'horizontal', confusable: ['Luxembourg', 'France', 'Russia', 'Croatia'] },
  { name: 'Ireland', emoji: '🇮🇪', family: 'vertical', confusable: ["Côte d'Ivoire", 'Italy', 'India'] },
  { name: 'Austria', emoji: '🇦🇹', family: 'horizontal', confusable: ['Latvia', 'Peru', 'Lebanon'] },
  { name: 'Greece', emoji: '🇬🇷', family: 'stripes', confusable: ['Uruguay', 'Israel', 'Finland'] },
  { name: 'Switzerland', emoji: '🇨🇭', family: 'cross', confusable: ['Denmark', 'Georgia', 'Tonga'] },
  { name: 'Ukraine', emoji: '🇺🇦', family: 'horizontal', confusable: ['Sweden', 'Kazakhstan', 'Palau'] },
  { name: 'USA', emoji: '🇺🇸', family: 'stripes', confusable: ['Liberia', 'Malaysia', 'Puerto Rico'] },
  { name: 'Brazil', emoji: '🇧🇷', family: 'other', confusable: ['Portugal', 'Jamaica', 'Bolivia'] }
];

// One mistake per country (the drawing lives in src/flag_drawings.js FAKE_FLAGS). `voice` is what
// the host says on the reveal; `reason` is printed on the card.
export const FAKES = {
  Germany: { type: 'inverted', reason: 'Upside down! Black belongs on top.', voice: "Germany is upside down. Black goes on top!" },
  France: { type: 'mirrored', reason: 'Mirrored! Blue belongs next to the pole.', voice: 'France is mirrored. Blue goes next to the pole!' },
  Japan: { type: 'star', reason: 'A star! Japan has a round red sun.', voice: 'Japan has a round sun, not a star!' },
  Sweden: { type: 'red_cross', reason: "Red cross! Sweden's cross is yellow.", voice: "Sweden's cross is yellow, not red!" },
  Switzerland: { type: 'inverted', reason: 'Colours swapped! That is the Red Cross emblem.', voice: 'That is the Red Cross emblem, not Switzerland!' },
  Italy: { type: 'orange_stripe', reason: 'Orange stripe! Italy ends in red.', voice: 'Italy ends in red. Orange is Ireland!' },
  Netherlands: { type: 'inverted', reason: 'Upside down! Red belongs on top.', voice: 'The Netherlands is upside down. Red goes on top!' },
  Poland: { type: 'inverted', reason: 'Red on top is Indonesia, not Poland.', voice: 'Red on top is Indonesia. Poland is white on top!' },
  Ukraine: { type: 'inverted', reason: 'Upside down! Blue sky above yellow wheat.', voice: 'Ukraine is upside down. Blue sky goes above the wheat!' },
  Belgium: { type: 'mirrored', reason: 'Mirrored! Black belongs next to the pole.', voice: 'Belgium is mirrored. Black goes next to the pole!' },
  Ireland: { type: 'mirrored', reason: "Orange first is Côte d'Ivoire.", voice: "Orange first is Côte d'Ivoire. Ireland starts green!" },
  Norway: { type: 'no_blue', reason: 'No blue cross! That is Denmark.', voice: 'No blue cross means that is Denmark!' },
  Finland: { type: 'red_cross', reason: "Red cross! Finland's cross is blue.", voice: "Finland's cross is blue, not red!" },
  Denmark: { type: 'blue_cross', reason: "Blue cross! Denmark's cross is white.", voice: "Denmark's cross is white, not blue!" },
  Greece: { type: 'seven_stripes', reason: 'Only 7 stripes! Greece has 9.', voice: 'Greece has nine stripes, not seven!' },
  USA: { type: 'eleven_stripes', reason: 'Only 11 stripes! The US has 13.', voice: 'The US flag has thirteen stripes, not eleven!' },
  Austria: { type: 'white_outside', reason: 'White outside! Austria is red, white, red.', voice: 'Austria is red, white, red. White goes in the middle!' },
  Spain: { type: 'inverted', reason: "Yellow outside! Spain's red bands frame the yellow.", voice: "Spain's red bands go on the outside!" },
  Brazil: { type: 'red_globe', reason: "Red globe! Brazil's globe is blue.", voice: "Brazil's globe is blue, not red!" }
};
