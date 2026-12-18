import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useCurrentUser, useProfilePhotoUrl } from "@/lib/data";
import { cn } from "@/lib/utils";

export function UserAvatar({
  className,
  fallbackClassName,
}: {
  className?: string;
  fallbackClassName?: string;
}) {
  const { data: user } = useCurrentUser();
  const photoUrl = useProfilePhotoUrl(user);
  const metadata = user?.user_metadata ?? {};
  const name = ((metadata["display_name"] as string | undefined) ??
    (metadata["full_name"] as string | undefined) ??
    user?.email?.split("@")[0] ??
    "") as string;
  const initial = (name || user?.email || "M").trim().slice(0, 1).toUpperCase();

  return (
    <Avatar className={cn("size-9 shrink-0", className)}>
      {photoUrl && (
        <AvatarImage
          src={photoUrl}
          alt={name ? `Foto de perfil de ${name}` : "Foto de perfil"}
          className="object-cover"
        />
      )}
      <AvatarFallback
        className={cn(
          "bg-[var(--surface-control)] text-xs font-extrabold text-primary",
          fallbackClassName,
        )}
      >
        {initial}
      </AvatarFallback>
    </Avatar>
  );
}
