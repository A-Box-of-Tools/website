/**
 * The letter behind "Try an example", and an answer to it.
 *
 * Nobody in it exists. The telephone number is from the range kept for fiction,
 * the address is example.com and the account is the one the IBAN standard uses
 * to show what an IBAN looks like.
 */

export const LETTER = `Please rewrite this so it is firm but polite.

Dear Mr Harold Finch,

I moved out of 14 Alder Street on 30 November and you still have my deposit.
You can reach me on +44 7700 900461 or at priya.raman@example.com. Please pay
it into GB82 WEST 1234 5698 7654 32.

Harold Finch told my flatmate in October that it would take ten days.

Thanks,
Priya Raman`;

/** What a model might send back, with the labels bent the ways they get bent. */
export function answerTo(label) {
  const [name, address, phone, email, account, sender] = [
    label('name', 'Harold Finch'), label('address', '14 Alder Street'),
    label('phone', '+44 7700 900461'), label('email', 'priya.raman@example.com'),
    label('account', 'GB82 WEST 1234 5698 7654 32'), label('name', 'Priya Raman'),
  ];
  return `Dear Mr ${name},

I am writing about the deposit for ${address}, which I left on 30 November. I
have not received it, although you said in October that it would take ten days.

Please pay it to ${account.replaceAll('_', '\\_')} within seven days. If there is
anything to discuss, I am on ${phone.slice(1, -1)} or ${email.toLowerCase()}.

Yours sincerely,
${sender}`;
}
