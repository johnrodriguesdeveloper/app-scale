import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"

interface MemberAvatarProps {
  avatarUrl?: string | null
  name?: string | null
  className?: string
  fallbackClassName?: string
}

export function MemberAvatar({ avatarUrl, name, className, fallbackClassName }: MemberAvatarProps) {
  const initial = name?.trim().charAt(0).toUpperCase() || "?"

  return (
    <Avatar className={cn("size-10", className)}>
      {avatarUrl && <AvatarImage src={avatarUrl} alt={name || "Avatar"} />}
      <AvatarFallback delayMs={avatarUrl ? 200 : undefined} className={cn("bg-primary/15 font-semibold text-link", fallbackClassName)}>
        {initial}
      </AvatarFallback>
    </Avatar>
  )
}
