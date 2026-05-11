import { z } from 'zod';

export const CreateDriverFormSchema = z.object({
  externalDriverRef: z.string().trim().min(1, 'Required').max(50),
  firstName: z.string().trim().min(1, 'Required').max(80),
  lastName: z.string().trim().min(1, 'Required').max(80),
  phone: z.string().trim().regex(/^[+\-()\d\s]{6,30}$/, 'Phone format').optional().or(z.literal('')),
  email: z.string().email().optional().or(z.literal('')),
  capabilityCodes: z.array(z.string()).default([]),
});
export type CreateDriverForm = z.infer<typeof CreateDriverFormSchema>;
