import type { AnchorHTMLAttributes, ReactNode } from "react";
import { navigate } from "./router";

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children?: ReactNode; prefetch?: boolean };

export default function Link({ href, onClick, prefetch: _p, ...rest }: Props) {
  const internal = href.startsWith("/");
  return (
    <a
      {...rest}
      href={internal ? "#" + href : href}
      onClick={(e) => {
        onClick?.(e);
        if (!internal || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || rest.target === "_blank") return;
        e.preventDefault();
        navigate(href);
      }}
    />
  );
}
