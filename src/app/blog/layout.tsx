import { PublicShell } from '../public-shell';

export default function BlogLayout({ children }: LayoutProps<'/blog'>) {
  return <PublicShell>{children}</PublicShell>;
}
