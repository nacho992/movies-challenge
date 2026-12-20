import {
  isSupportedTranslation,
  type TranslationLanguage,
  type TranslationSourceLanguage,
} from './translation.worker.protocol';

const PROTECTED_PATTERN =
  /https?:\/\/[^\s]+|www\.[^\s]+|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|@[\w.-]+|&(?:[a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);|<[^>]+>|(?:\p{Extended_Pictographic}|\p{Emoji_Presentation}|\p{Emoji_Modifier}|\p{Regional_Indicator}|\u200D|\uFE0F|\u20E3)+|[^\p{L}\p{M}\p{N}\s.,!?;:'"()[\]\-–—…«»“”‘’¿¡]+/gu;

const INVISIBLE_FORMAT_PATTERN = /[\u200B\u200C\u200E\u200F\u202A-\u202E\u2060\uFEFF]/g;

const ENGLISH_WORDS = new Set(
  (
    `the and is are was were be been being have has had do does did will would could should can may might must shall ` +
    `of in on at to for from with by about as into through during before after above below between out off over under ` +
    `again further then once here there when where why how all any both each few more most other some such no nor not ` +
    `only own same so than too very just but if or because while this that these those it its it's i me my mine myself ` +
    `hello world hi hey yes yeah please thanks thank nice cool wow` +
    `we our ours ourselves you your yours yourself yourselves he him his himself she her hers herself they them their ` +
    `theirs themselves what which who whom whose a an movie movies film films show shows series episode episodes season ` +
    `seasons review reviews text story plot pace pacing script writing direction directed director actor actors actress ` +
    `actresses cast character characters scene scenes ending start beginning middle finale soundtrack music score visual ` +
    `visuals effects vfx cgi animation dialogue funny fun amazing awesome great good bad terrible awful horrible boring ` +
    `bored love loved loves like liked likes enjoy enjoyed enjoys watching watch watched recommend recommended best worst ` +
    `better worse favorite favourite favourite disappointing disappointed predictable confusing confused interesting ` +
    `beautiful gorgeous stunning brilliant fantastic wonderful excellent perfect solid decent okay ok meh trash garbage ` +
    `waste cringe cheesy unique original generic formulaic refreshing powerful weak strong flat chemistry performance ` +
    `performances overrated underrated masterpiece peak mid worth time well really truly pretty quite absolutely totally ` +
    `simply maybe perhaps almost always never ever still yet already also however though although since even much many ` +
    `little lot bit vibe vibes energy emotional touching sad happy scary dark light slow fast long short new old young big ` +
    `small one two three first second third last next previous`
  ).split(/\s+/),
);

const SPANISH_WORDS = new Set(
  (
    `de la que el en y a los del se las por un para con no una su al lo como mas pero sus le ya o este si porque esta entre ` +
    `cuando muy sin sobre tambien me hasta hay donde quien desde todo nos durante todos uno les ni contra otros ese eso ante ` +
    `ellos e esto mi antes algunos que unos yo otro otras otra el tanto esa estos mucho quienes nada muchos cual poco ella ` +
    `estar estas algunas algo nosotros mis tu te ti tus ellas nosotras vosotros vosotras os mio mia tuyos tuyas suyos suyas ` +
    `nuestro nuestra nuestros nuestras vuestro vuestra vuestros vuestras pelicula peliculas serie series comentario ` +
    `comentarios historia argumento personaje personajes actuacion actuaciones direccion guion musica banda sonora final ` +
    `inicio escena escenas temporada temporadas episodio episodios buena bueno malo mala malisimo malisima excelente ` +
    `increible maravillosa maravilloso genial aburrida aburrido aburrimiento emocionante divertida divertido recomendable ` +
    `recomendada sobrevalorada sobrevalorado infravalorada infravalorado obra maestro maestra encanta encantan encanto ` +
    `encantar gusta gustan gusto amo ame veo vi vista visto ver mira mire disfrutar disfrute fantastica fantastico perfecta ` +
    `perfecto horrible espantosa espantoso decepcionante decepcion predecible confusa confuso interesante rara raro mejor ` +
    `peor muchisimo muchisima demasiado demasiada bastante poco poca solo sola solos solas tampoco aunque mientras pues ` +
    `entonces asi aqui alli ahi ahora siempre nunca jamas todavia casi quizas vez cosa cosas alguien nadie ninguno ninguna ` +
    `cada mismos mismas mismo misma es son era eran fue fueron estaba estaban tiene tienen hacer hace hola adios gracias ` +
    `bien mal regular flojo floja guay chulo chula mola encanta encantan gusta gustan gusto`
  ).split(/\s+/),
);

const PORTUGUESE_WORDS = new Set(
  (
    `nao muito muita bom boa filme filmes serie series gostei adorei otimo otima incrivel ruim pessimo pessima assistir ` +
    `assisti voce voces tambem ja so faz fez tem vou vai estou estao foi foram do da dos das um uma uns umas no na nos ` +
    `nas por pelo pela isso isto aquilo aqui ali agora sempre nunca quase tudo nada alguem ninguem cada outros outras ` +
    `mesmo mesma bem mal obrigado obrigada brasileiro brasileira portugues com`
  ).split(/\s+/),
);

const SPANISH_MARKERS = /[ñ¿¡áéíóúü]/giu;
const PORTUGUESE_MARKERS = /[ãõçêô]/giu;

interface TextPart {
  text: string;
  translate: boolean;
}

export type SourceLanguage = 'en' | 'es' | 'unknown';
export type TranslationChunkFn = (chunk: string) => Promise<string>;

/**
 * Removes control/invisible characters and normalizes Unicode while keeping
 * emojis, newlines and meaningful symbols intact for later preservation.
 */
function normalizeSpecialText(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/\r\n?/g, '\n')
    .replace(/\p{Cc}/gu, (char) => (char === '\n' || char === '\t' ? char : ''))
    .replace(INVISIBLE_FORMAT_PATTERN, '');
}

function splitTextParts(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(PROTECTED_PATTERN)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      parts.push({ text: text.slice(lastIndex, index), translate: true });
    }
    if (match[0]) {
      parts.push({ text: match[0], translate: false });
    }
    lastIndex = index + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push({ text: text.slice(lastIndex), translate: true });
  }

  return parts;
}

function foldToken(token: string): string {
  return token.normalize('NFD').replace(/\p{M}/gu, '');
}

/**
 * Lightweight, dependency-free language check for the only source language we
 * translate from. It intentionally stays conservative: unknown/short/emoji-only
 * text is not sent to the en->es engine.
 */
export function detectSourceLanguage(text: string): SourceLanguage {
  const cleaned = normalizeSpecialText(text).replace(PROTECTED_PATTERN, ' ');
  const tokens = cleaned.toLocaleLowerCase().match(/[\p{L}]+(?:'[\p{L}]+)?/gu) ?? [];
  if (tokens.length === 0) {
    return 'unknown';
  }

  let englishWords = 0;
  let spanishWords = 0;
  let portugueseWords = 0;
  for (const token of tokens) {
    const folded = foldToken(token);
    if (ENGLISH_WORDS.has(folded)) {
      englishWords += 1;
    }
    if (SPANISH_WORDS.has(folded)) {
      spanishWords += 1;
    }
    if (PORTUGUESE_WORDS.has(folded)) {
      portugueseWords += 1;
    }
  }

  const markerMatches = cleaned.match(SPANISH_MARKERS) ?? [];
  const markerScore = Math.min(markerMatches.length, 2) * 2;
  const englishScore = englishWords;
  const spanishScore = spanishWords + markerScore;
  const portugueseMarkers = cleaned.match(PORTUGUESE_MARKERS) ?? [];
  const portugueseScore = portugueseWords + Math.min(portugueseMarkers.length, 2) * 2;

  if (portugueseScore > 0 && portugueseScore >= englishScore && portugueseScore >= spanishScore) {
    return 'unknown';
  }
  if (spanishScore > englishScore) {
    return 'es';
  }
  if (englishScore > spanishScore) {
    return 'en';
  }
  if (spanishWords === 0 && englishWords >= 2) {
    return 'en';
  }
  return 'unknown';
}

export function shouldTranslateEnglishText(text: string): boolean {
  return detectSourceLanguage(text) === 'en';
}

/**
 * Resolves the actual source language for a translation request.
 * `auto` detects the source and requires it to be English or Spanish;
 * explicit sources are honored unless detection proves the opposite language.
 */
export function resolveTranslationSource(
  text: string,
  from: TranslationSourceLanguage,
  to: TranslationLanguage,
): TranslationLanguage | null {
  if (from !== 'auto' && from === to) {
    return null;
  }

  const detected = detectSourceLanguage(text);
  if (from === 'auto') {
    if (detected !== 'en' && detected !== 'es') {
      return null;
    }
    return detected === to || !isSupportedTranslation(detected, to) ? null : detected;
  }

  if (detected !== 'unknown' && detected !== from) {
    return null;
  }
  return isSupportedTranslation(from, to) ? from : null;
}

function splitChunks(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) {
    return [text];
  }

  const chunks: string[] = [];
  let remaining = text;

  while (remaining.length > maxChars) {
    const window = remaining.slice(0, maxChars);
    let cut = -1;
    const sentenceEnd = /[.!?…]["')\]]*\s+/gu;

    for (const match of window.matchAll(sentenceEnd)) {
      const end = (match.index ?? 0) + match[0].length;
      if (end <= maxChars && end > maxChars * 0.3) {
        cut = end;
      }
    }

    if (cut < 0) {
      const whitespace = window.lastIndexOf(' ');
      if (whitespace > maxChars * 0.3) {
        cut = whitespace + 1;
      }
    }

    if (cut <= 0) {
      cut = maxChars;
    }

    chunks.push(remaining.slice(0, cut));
    remaining = remaining.slice(cut);
  }

  if (remaining.length > 0) {
    chunks.push(remaining);
  }

  return chunks;
}

async function translateTextPart(
  text: string,
  translateChunk: TranslationChunkFn,
  maxChars: number,
): Promise<string> {
  const outerMatch = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
  const leading = outerMatch?.[1] ?? '';
  const core = outerMatch?.[2] ?? text;
  const trailing = outerMatch?.[3] ?? '';

  if (!core || !/\p{L}/u.test(core)) {
    return text;
  }

  const translatedChunks: string[] = [];
  for (const chunk of splitChunks(core, maxChars)) {
    const chunkMatch = /^(\s*)([\s\S]*?)(\s*)$/.exec(chunk);
    const chunkLeading = chunkMatch?.[1] ?? '';
    const chunkCore = chunkMatch?.[2] ?? chunk;
    const chunkTrailing = chunkMatch?.[3] ?? '';

    if (!chunkCore || !/\p{L}/u.test(chunkCore)) {
      translatedChunks.push(chunk);
      continue;
    }

    const translated = await translateChunk(chunkCore);
    if (typeof translated !== 'string' || !translated.trim() || translated.includes('\uFFFD')) {
      throw new Error('Translation pipeline returned an empty result or invalid output');
    }

    translatedChunks.push(`${chunkLeading}${translated.trim()}${chunkTrailing}`);
  }

  return `${leading}${translatedChunks.join('')}${trailing}`;
}

/**
 * Translates only the translatable English portions of a text while preserving
 * emojis, URLs, mentions, entities, HTML tags, symbols and original spacing.
 * Long text is split into safe chunks before reaching the translation engine.
 */
export async function translatePreservingSpecialText(
  text: string,
  translateChunk: TranslationChunkFn,
  maxChars = 400,
): Promise<string> {
  const normalized = normalizeSpecialText(text);
  if (!normalized.trim()) {
    return text;
  }

  const output: string[] = [];
  for (const part of splitTextParts(normalized)) {
    if (!part.translate || !/\p{L}/u.test(part.text)) {
      output.push(part.text);
      continue;
    }
    output.push(await translateTextPart(part.text, translateChunk, maxChars));
  }
  return output.join('');
}
