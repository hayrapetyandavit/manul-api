import { DateTime } from 'luxon';
import { BookingNotification } from '../notification.types';

export type EmailContent = { subject: string; text: string; html: string };

export function bookingEmail(
  notification: BookingNotification,
  frontendUrl: string,
): EmailContent {
  const { recipient, booking } = notification;
  const { subject, message, action } = wording(notification);
  const greeting = recipient.firstName ? `Hi ${recipient.firstName},` : 'Hi,';
  const details = [
    ['Pet', booking.petName],
    ['Service', booking.serviceName],
    ['When', visitTime(booking)],
  ];
  const path = recipient.party === 'sitter' ? 'sitter/bookings' : 'bookings';
  const url = `${frontendUrl.replace(/\/+$/, '')}/${path}/${booking.id}`;

  return {
    // Names come from users, and a subject has to stay on one line.
    subject: subject.replace(/\s+/g, ' '),
    text: [
      greeting,
      message,
      details.map(([label, value]) => `${label}: ${value}`).join('\n'),
      `${action}: ${url}`,
    ].join('\n\n'),
    html: [
      `<p>${escapeHtml(greeting)}</p>`,
      `<p>${escapeHtml(message)}</p>`,
      `<p>${details
        .map(([label, value]) => `<b>${label}:</b> ${escapeHtml(value)}`)
        .join('<br>')}</p>`,
      `<p><a href="${escapeHtml(url)}">${action}</a></p>`,
    ].join('\n'),
  };
}

function wording({
  topic,
  recipient,
  otherPartyName,
  booking,
}: BookingNotification) {
  const other =
    otherPartyName ??
    (recipient.party === 'owner' ? 'The sitter' : 'The owner');
  const pet = booking.petName;

  switch (topic) {
    case 'booking.created':
      return {
        subject: `New sitting request for ${pet}`,
        message: `${other} would like you to look after ${pet}. Please accept or decline before the visit starts.`,
        action: 'Answer the request',
      };
    case 'booking.accepted':
      return {
        subject: `Your booking for ${pet} is accepted`,
        message: `${other} accepted your request to look after ${pet}.`,
        action: 'View the booking',
      };
    case 'booking.declined':
      return {
        subject: `Your request for ${pet} was declined`,
        message: `${other} can't look after ${pet} this time. You can send a request to another sitter.`,
        action: 'View the request',
      };
    case 'booking.cancelled':
      return {
        subject: `Booking for ${pet} was cancelled`,
        message: `${other} cancelled the booking for ${pet}.`,
        action: 'View the booking',
      };
  }
}

/** 'Fri, Jan 1, 2027, 10:00 AM to 12:00 PM (Asia/Yerevan)' */
function visitTime({
  startTime,
  endTime,
  timezone,
}: BookingNotification['booking']) {
  const [start, end] = [startTime, endTime].map((time) =>
    DateTime.fromJSDate(time, { zone: timezone }).setLocale('en-US'),
  );
  const day = 'EEE, MMM d, yyyy, h:mm a';
  const until = end.toFormat(start.hasSame(end, 'day') ? 'h:mm a' : day);

  return `${start.toFormat(day)} to ${until} (${timezone})`;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
