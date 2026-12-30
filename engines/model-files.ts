/** 내려받은 만큼 알려 주면서 파일을 받는다. Worker 안에서 쓴다. */
export async function download(path: string, onBytes: (count: number) => void) {
  const response = await fetch(path);
  if (!response.ok || !response.body) throw new Error("download");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    length += value.byteLength;
    onBytes(value.byteLength);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

/** 라이브러리가 안내 문구까지 오류로 내보내서 진짜 오류만 남긴다. */
export function printModelLog(line: string) {
  if (/^(INFO:|I\d{4} |WARNING:|W\d{4} )/.test(line)) console.debug(line);
  else console.error(line);
}
