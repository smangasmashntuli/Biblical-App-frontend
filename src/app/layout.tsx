import "./globals.css";

export const metadata = {
  title: "Biblical Chat | A companion for exploring Scripture",
  description: "A quiet space to put your concerns into words.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
