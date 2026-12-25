/** The address customers can write to, or null while none is set up. */
export function supportEmail(): string | null {
  const email = process.env["SUPPORT_EMAIL"]?.trim() ?? "";
  // Strict on purpose: it is put into a web page and a mailto: link.
  return /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(email) ? email : null;
}
