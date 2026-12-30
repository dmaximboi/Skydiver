// Models like markdown; a phone chat shows the raw symbols. Code blocks are left untouched.
export function cleanReply(raw: string): string {
  return raw
    .split(/(```[\s\S]*?```)/g)
    .map((part) => {
      if (part.startsWith("```")) return part.replace(/^```[\w+-]*\n?/, "\n").replace(/```$/, "");
      return part
        .replace(/^\s{0,3}#{1,6}\s+/gm, "")
        .replace(/^\s{0,3}>\s?/gm, "")
        .replace(/^\s*[*+]\s+/gm, "• ")
        .replace(/!?\[([^\]]*)\]\((https?:[^)\s]+)\)/g, "$1 $2")
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .replace(/__([^_\n]+)__/g, "$1")
        .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/gm, "$1$2")
        .replace(/\*\*/g, "")
        .replace(/`([^`\n]*)`/g, "$1")
        .replace(/(^|[\s(])["“]([^"“”\n]{1,200})["”](?=[\s).,!?:;]|$)/gm, "$1$2")
        .replace(/\s*—\s*/g, ", ");
    })
    .join("")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
