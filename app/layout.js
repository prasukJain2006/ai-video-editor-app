import "./globals.css";

export const metadata = {
  title: "CutKaro — AI Video Editor",
  description: "Videos upload karo, AI important hisse rakhega, captions lagayega, aur tumhare Instagram profile ko dekhkar niche ke hisaab se suggestions dega.",
};

export const viewport = { themeColor: "#101014" };

export default function RootLayout({ children }) {
  return (
    <html lang="hi">
      <body>{children}</body>
    </html>
  );
}
