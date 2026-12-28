/* Every font comes with the app, so it works offline and nobody else learns what is being written. */
import "@fontsource/literata/latin-400.css";
import "@fontsource/literata/latin-700.css";
import "@fontsource/literata/latin-400-italic.css";
import "@fontsource/lora/latin-400.css";
import "@fontsource/lora/latin-700.css";
import "@fontsource/lora/latin-400-italic.css";
import "@fontsource/eb-garamond/latin-400.css";
import "@fontsource/eb-garamond/latin-700.css";
import "@fontsource/eb-garamond/latin-400-italic.css";
import "@fontsource/cormorant-garamond/latin-400.css";
import "@fontsource/cormorant-garamond/latin-700.css";
import "@fontsource/cormorant-garamond/latin-400-italic.css";
import "@fontsource/crimson-pro/latin-400.css";
import "@fontsource/crimson-pro/latin-700.css";
import "@fontsource/crimson-pro/latin-400-italic.css";
import "@fontsource/spectral/latin-400.css";
import "@fontsource/spectral/latin-700.css";
import "@fontsource/spectral/latin-400-italic.css";
import "@fontsource/merriweather/latin-400.css";
import "@fontsource/merriweather/latin-700.css";
import "@fontsource/merriweather/latin-400-italic.css";
import "@fontsource/libre-baskerville/latin-400.css";
import "@fontsource/libre-baskerville/latin-700.css";
import "@fontsource/libre-baskerville/latin-400-italic.css";
import "@fontsource/playfair-display/latin-400.css";
import "@fontsource/playfair-display/latin-700.css";
import "@fontsource/playfair-display/latin-400-italic.css";
import "@fontsource/dm-serif-display/latin-400.css";
import "@fontsource/dm-serif-display/latin-400-italic.css";
import "@fontsource/figtree/latin-400.css";
import "@fontsource/figtree/latin-700.css";
import "@fontsource/figtree/latin-400-italic.css";
import "@fontsource/nunito/latin-400.css";
import "@fontsource/nunito/latin-700.css";
import "@fontsource/nunito/latin-400-italic.css";
import "@fontsource/work-sans/latin-400.css";
import "@fontsource/work-sans/latin-700.css";
import "@fontsource/work-sans/latin-400-italic.css";
import "@fontsource/lexend/latin-400.css";
import "@fontsource/lexend/latin-700.css";
import "@fontsource/atkinson-hyperlegible/latin-400.css";
import "@fontsource/atkinson-hyperlegible/latin-700.css";
import "@fontsource/atkinson-hyperlegible/latin-400-italic.css";
import "@fontsource/opendyslexic/latin-400.css";
import "@fontsource/opendyslexic/latin-700.css";
import "@fontsource/opendyslexic/latin-400-italic.css";
import "@fontsource/gabarito/latin-400.css";
import "@fontsource/gabarito/latin-700.css";
import "@fontsource/comfortaa/latin-400.css";
import "@fontsource/comfortaa/latin-700.css";
import "@fontsource/baloo-2/latin-400.css";
import "@fontsource/baloo-2/latin-700.css";
import "@fontsource/unbounded/latin-400.css";
import "@fontsource/unbounded/latin-700.css";
import "@fontsource/bebas-neue/latin-400.css";
import "@fontsource/courier-prime/latin-400.css";
import "@fontsource/courier-prime/latin-700.css";
import "@fontsource/courier-prime/latin-400-italic.css";
import "@fontsource/special-elite/latin-400.css";
import "@fontsource/space-mono/latin-400.css";
import "@fontsource/space-mono/latin-700.css";
import "@fontsource/space-mono/latin-400-italic.css";
import "@fontsource/vt323/latin-400.css";
import "@fontsource/pixelify-sans/latin-400.css";
import "@fontsource/pixelify-sans/latin-700.css";
import "@fontsource/caveat/latin-400.css";
import "@fontsource/caveat/latin-700.css";
import "@fontsource/patrick-hand/latin-400.css";
import "@fontsource/dancing-script/latin-400.css";
import "@fontsource/dancing-script/latin-700.css";
import "@fontsource/pacifico/latin-400.css";
import "@fontsource/permanent-marker/latin-400.css";
import "@fontsource/im-fell-english/latin-400.css";
import "@fontsource/im-fell-english/latin-400-italic.css";
import "@fontsource/cinzel/latin-400.css";
import "@fontsource/cinzel/latin-700.css";
import "@fontsource/berkshire-swash/latin-400.css";
import "@fontsource/grenze-gotisch/latin-400.css";
import "@fontsource/grenze-gotisch/latin-700.css";
import "@fontsource/unifrakturcook/latin-700.css";
import "@fontsource/shrikhand/latin-400.css";
export const FONTS = {
  "For long reading": [
    "Literata",
    "Lora",
    "EB Garamond",
    "Cormorant Garamond",
    "Crimson Pro",
    "Spectral",
    "Merriweather",
    "Libre Baskerville",
    "Playfair Display",
    "DM Serif Display"
  ],
  "Clean": [
    "Figtree",
    "Nunito",
    "Work Sans",
    "Lexend",
    "Atkinson Hyperlegible",
    "OpenDyslexic",
    "Gabarito",
    "Comfortaa",
    "Baloo 2",
    "Unbounded",
    "Bebas Neue"
  ],
  "Typewriter and screen": [
    "Courier Prime",
    "Special Elite",
    "Space Mono",
    "VT323",
    "Pixelify Sans"
  ],
  "Handwriting": [
    "Caveat",
    "Patrick Hand",
    "Dancing Script",
    "Pacifico",
    "Permanent Marker"
  ],
  "Storybook and gothic": [
    "IM Fell English",
    "Cinzel",
    "Berkshire Swash",
    "Grenze Gotisch",
    "UnifrakturCook",
    "Shrikhand"
  ]
};
export const ALL = Object.values(FONTS).flat();
export const fontCss = (f) => `"${ALL.includes(f) ? f : "Literata"}", "Noto Serif", Georgia, serif`;
/* which files a PDF needs: name -> folder, and whether it has bold and italic of its own */
export const FILES = {"Literata": ["literata", true, true], "Lora": ["lora", true, true], "EB Garamond": ["eb-garamond", true, true], "Cormorant Garamond": ["cormorant-garamond", true, true], "Crimson Pro": ["crimson-pro", true, true], "Spectral": ["spectral", true, true], "Merriweather": ["merriweather", true, true], "Libre Baskerville": ["libre-baskerville", true, true], "Playfair Display": ["playfair-display", true, true], "DM Serif Display": ["dm-serif-display", false, true], "Figtree": ["figtree", true, true], "Nunito": ["nunito", true, true], "Work Sans": ["work-sans", true, true], "Lexend": ["lexend", true, false], "Atkinson Hyperlegible": ["atkinson-hyperlegible", true, true], "OpenDyslexic": ["opendyslexic", true, true], "Gabarito": ["gabarito", true, false], "Comfortaa": ["comfortaa", true, false], "Baloo 2": ["baloo-2", true, false], "Unbounded": ["unbounded", true, false], "Bebas Neue": ["bebas-neue", false, false], "Courier Prime": ["courier-prime", true, true], "Special Elite": ["special-elite", false, false], "Space Mono": ["space-mono", true, true], "VT323": ["vt323", false, false], "Pixelify Sans": ["pixelify-sans", true, false], "Caveat": ["caveat", true, false], "Patrick Hand": ["patrick-hand", false, false], "Dancing Script": ["dancing-script", true, false], "Pacifico": ["pacifico", false, false], "Permanent Marker": ["permanent-marker", false, false], "IM Fell English": ["im-fell-english", false, true], "Cinzel": ["cinzel", true, false], "Berkshire Swash": ["berkshire-swash", false, false], "Grenze Gotisch": ["grenze-gotisch", true, false], "UnifrakturCook": ["unifrakturcook", true, false], "Shrikhand": ["shrikhand", false, false]};
