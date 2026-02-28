import { Contact } from '@prisma/client';

export interface ConsolidatedContact {
  primaryContactId: number;
  emails: string[];
  phoneNumbers: string[];
  secondaryContactIds: number[];
}

export function consolidateContacts(contacts: Contact[]): ConsolidatedContact {
  if (contacts.length === 0) {
    throw new Error('No contacts to consolidate');
  }

  const activeContacts = contacts.filter(c => !c.deletedAt);

  if (activeContacts.length === 0) {
    throw new Error('No active contacts to consolidate');
  }

  const primaryContact = activeContacts
    .filter(c => c.linkPrecedence === 'primary')
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())[0];

  if (!primaryContact) {
    throw new Error('No primary contact found');
  }

  const allLinkedContacts = activeContacts.filter(
    c => c.id === primaryContact.id || c.linkedId === primaryContact.id
  );

  const emails = Array.from(
    new Set(
      allLinkedContacts
        .map(c => c.email)
        .filter((e): e is string => Boolean(e))
    )
  );

  const phoneNumbers = Array.from(
    new Set(
      allLinkedContacts
        .map(c => c.phoneNumber)
        .filter((p): p is string => Boolean(p))
    )
  );

  const primaryEmail = primaryContact.email;
  if (primaryEmail) {
    emails.sort((a, b) => (a === primaryEmail ? -1 : b === primaryEmail ? 1 : 0));
  }

  const primaryPhone = primaryContact.phoneNumber;
  if (primaryPhone) {
    phoneNumbers.sort((a, b) => (a === primaryPhone ? -1 : b === primaryPhone ? 1 : 0));
  }

  const secondaryContactIds = allLinkedContacts
    .filter(c => c.id !== primaryContact.id && c.linkPrecedence === 'secondary')
    .map(c => c.id)
    .sort((a, b) => a - b);

  return {
    primaryContactId: primaryContact.id,
    emails,
    phoneNumbers,
    secondaryContactIds,
  };
}

export function findOldestPrimary(contacts: Contact[]): Contact {
  const primaries = contacts.filter(c => c.linkPrecedence === 'primary' && !c.deletedAt);

  if (primaries.length === 0) {
    throw new Error('No primary contacts found');
  }

  return primaries.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())[0];
}

export function getAllLinkedContactIds(contacts: Contact[]): number[] {
  const contactMap = new Map(contacts.map(c => [c.id, c]));
  const visited = new Set<number>();
  const result: number[] = [];

  function traverse(contactId: number): void {
    if (visited.has(contactId)) return;

    const contact = contactMap.get(contactId);
    if (!contact || contact.deletedAt) return;

    visited.add(contactId);
    result.push(contactId);

    if (contact.linkedId && !visited.has(contact.linkedId)) {
      traverse(contact.linkedId);
    }

    contacts
      .filter(c => c.linkedId === contactId && !visited.has(c.id))
      .forEach(c => traverse(c.id));
  }

  contacts.forEach(c => {
    if (!visited.has(c.id)) {
      traverse(c.id);
    }
  });

  return result;
}
