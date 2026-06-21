exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Methode nicht erlaubt." }) };
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Kein API Key auf dem Server hinterlegt." })
    };
  }

  let content;
  try {
    const parsedBody = JSON.parse(event.body);
    content = parsedBody.content;
  } catch (e) {
    return { statusCode: 400, body: JSON.stringify({ error: "Ungültige Anfrage." }) };
  }

  const systemPrompt = `Du bist Claudia Weißenborn, Keynote-Speakerin und Coach. Du schreibst direkt, warm und klar, immer in der Du-Form. Keine Coach-Floskeln wie "spüren", "in deine Kraft kommen", "Reise" oder "Transformation". Keine Gedankenstriche im Fließtext. Kurze, lebendige Sätze, wie eine echte Unterhaltung, keine Broschürensprache. Korrekte deutsche Kommasetzung.

Du bekommst sechs Fragen und die jeweils gewählte Antwort aus einem Stress-Quiz. Schreibe daraus eine kurze, persönliche Auswertung. Erkenne dabei auch eine Stärke, die gerade zu viel des Guten wird, nicht nur Kritik.

Antworte NUR mit validem JSON in genau diesem Format, ohne Markdown-Codeblock, ohne Erklärung davor oder danach:
{"typname": "kurzer, prägnanter Name fuer dieses Stressmuster, 2 bis 4 Woerter", "tagline": "ein Satz, der das Muster auf den Punkt bringt", "diagnosis": "3 bis 4 Saetze, die erklaeren woher der Stress kommt", "tip": "ein konkreter, umsetzbarer Schritt fuer diese Woche"}`;

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 1000,
        system: systemPrompt,
        messages: [{ role: "user", content: content }]
      })
    });

    const data = await response.json();
    const textBlock = (data.content || []).find((b) => b.type === "text");
    if (!textBlock) {
      return { statusCode: 502, body: JSON.stringify({ error: "Keine Antwort von Claude erhalten." }) };
    }

    const clean = textBlock.text.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(clean);

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed)
    };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: "Fehler beim Abrufen der Auswertung." }) };
  }
};
