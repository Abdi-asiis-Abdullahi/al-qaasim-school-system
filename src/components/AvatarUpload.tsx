import { useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Upload, X, User } from "lucide-react";
import { toast } from "sonner";

interface Props {
  value: string | null;
  onChange: (url: string | null) => void;
  folder?: string; // "students" | "teachers"
  size?: number;
}

export function AvatarUpload({ value, onChange, folder = "misc", size = 96 }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const handleFile = async (file: File) => {
    if (!["image/jpeg", "image/png", "image/webp", "image/jpg"].includes(file.type)) {
      return toast.error("Please upload JPG, PNG, or WEBP");
    }
    if (file.size > 5 * 1024 * 1024) return toast.error("Max 5MB");
    setBusy(true);
    const ext = file.name.split(".").pop();
    const path = `${folder}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("avatars").upload(path, file, {
      cacheControl: "3600", upsert: false, contentType: file.type,
    });
    if (error) { setBusy(false); return toast.error(error.message); }
    const { data } = supabase.storage.from("avatars").getPublicUrl(path);
    onChange(data.publicUrl);
    setBusy(false);
    toast.success("Photo uploaded");
  };

  return (
    <div className="flex items-center gap-3">
      <div
        className="flex items-center justify-center overflow-hidden rounded-full bg-gradient-cyan text-primary-foreground border"
        style={{ width: size, height: size }}
      >
        {value ? (
          <img src={value} alt="avatar" className="h-full w-full object-cover" />
        ) : (
          <User className="h-1/2 w-1/2 opacity-80" />
        )}
      </div>
      <div className="flex flex-col gap-2">
        <input
          ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
          onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ""; }}
        />
        <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()} disabled={busy}>
          <Upload className="mr-2 h-4 w-4" />{busy ? "Uploading…" : value ? "Replace" : "Upload photo"}
        </Button>
        {value && (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
            <X className="mr-2 h-4 w-4" />Remove
          </Button>
        )}
      </div>
    </div>
  );
}
