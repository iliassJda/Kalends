import { PublicShell } from '../public-shell';

export default function CancelLayout({ children }: LayoutProps<'/cancel'>) {
  return <PublicShell>{children}</PublicShell>;
}
