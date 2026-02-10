export const metadata = {
  title: 'Claude WS Server',
  description: 'Lightweight API server for Claude Workspace',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
