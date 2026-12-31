import Link from "next/link"

// Only the idle queue should preload authenticated routes, including on mobile.
export function MemberLink(props: React.ComponentProps<typeof Link>) {
  return <Link {...props} prefetch={false} />
}
