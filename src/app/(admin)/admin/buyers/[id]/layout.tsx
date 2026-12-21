// The page itself holds no data (the browser loads that), so it is built once and then served from the nearest place.
export const generateStaticParams = () => [];

export default function Layout({ children }: { children: React.ReactNode }) { return children; }
