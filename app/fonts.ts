import { Caveat, Google_Sans_Flex } from "next/font/google";

export const googleSansFlex = Google_Sans_Flex({
  subsets: ["latin"],
  weight: "variable",
  axes: ["ROND", "opsz", "wdth", "GRAD"],
  display: "swap",
  variable: "--font-google-sans-flex",
});

/* The handwriting around the dock. Only the desktop dock uses it, so phones never fetch it. */
export const caveat = Caveat({ subsets: ["latin"], weight: "400", display: "swap", preload: false });
