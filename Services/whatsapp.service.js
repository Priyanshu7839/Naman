async function post(payload) {
  const { WA_TOKEN, PHONE_NUMBER_ID } = process.env;
  const r = await fetch(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${WA_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', ...payload }),
  });
  if (!r.ok) throw new Error(`WA send failed: ${r.status}`);   // never log the body
}

export const sendImage = (to, link, caption) =>
  post({
    to,
    type: 'image',
    image: { link, ...(caption ? { caption: caption.slice(0, 1024) } : {}) },
  });

export const sendText = (to, body) =>
  post({ to, type: 'text', text: { body: body.slice(0, 4096) } });

// rows: [{ id, title, description? }] (max 10 rows total)
export const sendList = (to, body, rows, { header, footer, button = 'View options' } = {}) =>
  post({
    to,
    type: 'interactive',
    interactive: {
      type: 'list',
      ...(header ? { header: { type: 'text', text: header.slice(0, 60) } } : {}),
      body: { text: body.slice(0, 1024) },
      ...(footer ? { footer: { text: footer.slice(0, 60) } } : {}),
      action: {
        button: button.slice(0, 20),
        sections: [{
          title: 'Select one',
          rows: rows.map((r) => ({
            id: r.id,
            title: r.title.slice(0, 24),
            ...(r.description ? { description: r.description.slice(0, 72) } : {}),
          })),
        }],
      },
    },
  });

// buttons: [{ id, title }] (max 3, title max 20 chars); imageUrl is optional (JPEG/PNG, public https)
export const sendButtons = (to, body, buttons, { imageUrl } = {}) =>
  post({
    to,
    type: 'interactive',
    interactive: {
      type: 'button',
      ...(imageUrl ? { header: { type: 'image', image: { link: imageUrl } } } : {}),
      body: { text: body.slice(0, 1024) },
      action: {
        buttons: buttons.map((b) => ({
          type: 'reply',
          reply: { id: b.id, title: b.title.slice(0, 20) },
        })),
      },
    },
  });