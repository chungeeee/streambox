import fs from "fs/promises";

/** Convert SRT to WebVTT */
export function srtToVtt(srt: string): string {
  const vtt = srt
    .replace(/\r\n/g, "\n")
    .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2");
  return "WEBVTT\n\n" + vtt.trim() + "\n";
}

/** Convert ASS/SSA to WebVTT (extract dialogue lines only) */
export function assToVtt(ass: string): string {
  const lines = ass.replace(/\r\n/g, "\n").split("\n");
  const dialogues: { start: string; end: string; text: string }[] = [];

  for (const line of lines) {
    if (!line.startsWith("Dialogue:")) continue;

    // Dialogue: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text
    const parts = line.substring(10).split(",");
    if (parts.length < 10) continue;

    const start = assTimeToVtt(parts[1].trim());
    const end = assTimeToVtt(parts[2].trim());
    const text = parts.slice(9).join(",")
      .replace(/\{[^}]*\}/g, "")  // strip ASS override tags
      .replace(/\\N/g, "\n")       // line break
      .replace(/\\n/g, "\n")
      .trim();

    if (text) {
      dialogues.push({ start, end, text });
    }
  }

  let vtt = "WEBVTT\n\n";
  dialogues.forEach((d, i) => {
    vtt += `${i + 1}\n${d.start} --> ${d.end}\n${d.text}\n\n`;
  });

  return vtt;
}

/** Convert ASS time format (H:MM:SS.CC) to VTT (HH:MM:SS.MMM) */
function assTimeToVtt(time: string): string {
  const match = time.match(/(\d+):(\d{2}):(\d{2})\.(\d{2})/);
  if (!match) return "00:00:00.000";

  const h = match[1].padStart(2, "0");
  const m = match[2];
  const s = match[3];
  const cs = match[4];

  return `${h}:${m}:${s}.${cs}0`;
}

/** Convert SMI to WebVTT */
export function smiToVtt(smi: string): string {
  const lines = smi.replace(/\r\n/g, "\n").split("\n");
  const cues: { time: number; text: string }[] = [];

  for (const line of lines) {
    const match = line.match(/<SYNC\s+Start=(\d+)>/i);
    if (!match) continue;

    const time = parseInt(match[1]);
    // Strip tags and extract plain text
    let text = line
      .replace(/<SYNC[^>]*>/gi, "")
      .replace(/<P[^>]*>/gi, "")
      .replace(/<\/P>/gi, "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/gi, " ")
      .trim();

    cues.push({ time, text });
  }

  let vtt = "WEBVTT\n\n";
  for (let i = 0; i < cues.length; i++) {
    const start = cues[i];
    if (!start.text) continue;

    const end = cues[i + 1]?.time || start.time + 5000;
    vtt += `${msToVttTime(start.time)} --> ${msToVttTime(end)}\n${start.text}\n\n`;
  }

  return vtt;
}

/** Convert milliseconds to VTT time format */
function msToVttTime(ms: number): string {
  const h = Math.floor(ms / 3600000).toString().padStart(2, "0");
  const m = Math.floor((ms % 3600000) / 60000).toString().padStart(2, "0");
  const s = Math.floor((ms % 60000) / 1000).toString().padStart(2, "0");
  const mil = (ms % 1000).toString().padStart(3, "0");
  return `${h}:${m}:${s}.${mil}`;
}

/** Load a subtitle file and return its WebVTT representation */
export async function loadSubtitleAsVtt(filePath: string): Promise<string> {
  const content = await fs.readFile(filePath, "utf-8");
  const ext = filePath.toLowerCase();

  if (ext.endsWith(".vtt")) {
    return content;
  } else if (ext.endsWith(".ass") || ext.endsWith(".ssa")) {
    return assToVtt(content);
  } else if (ext.endsWith(".smi")) {
    return smiToVtt(content);
  } else {
    return srtToVtt(content);
  }
}
