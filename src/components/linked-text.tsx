/** Tekst z arkusza z adresami jako klikalnymi linkami. Nowa karta, żeby nie wychodzić z zadania. */
export function LinkedText({ text }: { text: string }) {
  return text.split(/(https?:\/\/\S+)/).map((part, i) =>
    i % 2 === 1 ? (
      <a key={i} href={part} target="_blank" rel="noreferrer" className="break-all font-semibold underline underline-offset-4">
        {part}
      </a>
    ) : (
      part
    ),
  );
}
