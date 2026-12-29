import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Istanbul Portrait — Local Istanbul Photographer",
    short_name: "Istanbul Portrait",
    description:
      "Book a local Istanbul photographer for private rooftop, flying dress, couple, proposal, family, and solo photoshoots with 48h delivery.",
    start_url: "/en",
    display: "standalone",
    background_color: "#faf8f5",
    theme_color: "#faf8f5",
    icons: [
      {
        src: "/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
      {
        src: "/favicon.ico",
        sizes: "48x48",
        type: "image/x-icon",
      },
    ],
  };
}
