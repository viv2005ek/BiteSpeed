import { LinkPrecedence } from '@prisma/client';
import prisma from '../prisma/client';
import { IdentifyRequest } from '../validators/identify.schema';
import {
  ConsolidatedContact,
  consolidateContacts,
  findOldestPrimary,
  getAllLinkedContactIds,
} from '../utils/reconciliation';

export class IdentityService {
  async identify(request: IdentifyRequest): Promise<ConsolidatedContact> {
    const { email, phoneNumber } = request;

    return await prisma.$transaction(async (tx) => {
      const matchingContacts = await tx.contact.findMany({
        where: {
          OR: [
            email ? { email } : {},
            phoneNumber ? { phoneNumber } : {},
          ].filter(condition => Object.keys(condition).length > 0),
          deletedAt: null,
        },
        orderBy: {
          createdAt: 'asc',
        },
      });

      if (matchingContacts.length === 0) {
        const newContact = await tx.contact.create({
          data: {
            email: email || null,
            phoneNumber: phoneNumber || null,
            linkPrecedence: LinkPrecedence.primary,
          },
        });

        return {
          primaryContactId: newContact.id,
          emails: newContact.email ? [newContact.email] : [],
          phoneNumbers: newContact.phoneNumber ? [newContact.phoneNumber] : [],
          secondaryContactIds: [],
        };
      }

      const allLinkedIds = getAllLinkedContactIds(matchingContacts);
      const allContacts = await tx.contact.findMany({
        where: {
          id: { in: allLinkedIds },
          deletedAt: null,
        },
        orderBy: {
          createdAt: 'asc',
        },
      });

      const oldestPrimary = findOldestPrimary(allContacts);

      const primaries = allContacts.filter(
        c => c.linkPrecedence === LinkPrecedence.primary && c.id !== oldestPrimary.id
      );

      if (primaries.length > 0) {
        await tx.contact.updateMany({
          where: {
            id: { in: primaries.map(p => p.id) },
          },
          data: {
            linkedId: oldestPrimary.id,
            linkPrecedence: LinkPrecedence.secondary,
          },
        });

        await tx.contact.updateMany({
          where: {
            linkedId: { in: primaries.map(p => p.id) },
          },
          data: {
            linkedId: oldestPrimary.id,
          },
        });
      }

      const updatedContacts = await tx.contact.findMany({
        where: {
          OR: [
            { id: oldestPrimary.id },
            { linkedId: oldestPrimary.id },
          ],
          deletedAt: null,
        },
      });

      const hasNewEmail = email && !updatedContacts.some(c => c.email === email);
      const hasNewPhone = phoneNumber && !updatedContacts.some(c => c.phoneNumber === phoneNumber);
      const isExactMatch = updatedContacts.some(
        c => c.email === email && c.phoneNumber === phoneNumber
      );

      if ((hasNewEmail || hasNewPhone) && !isExactMatch) {
        const newSecondary = await tx.contact.create({
          data: {
            email: email || null,
            phoneNumber: phoneNumber || null,
            linkedId: oldestPrimary.id,
            linkPrecedence: LinkPrecedence.secondary,
          },
        });

        updatedContacts.push(newSecondary);
      }

      return consolidateContacts(updatedContacts);
    });
  }
}

export const identityService = new IdentityService();
