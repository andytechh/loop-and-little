import {z} from 'zod';

export const slug=z.string().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/,'Use lowercase letters, numbers and single hyphens.');
export const category=z.enum(['small','large','random']);
export const price=z.number().int().min(100).max(10000000);
export const stock=z.number().int().min(0).max(10000);
export const email=z.string().trim().max(254).pipe(z.email('Enter a valid email address.'));
export const displayName=z.string().trim().max(80).regex(/^[^\p{Cc}]*$/u,'Enter a name without control characters.');
export const zone=z.enum(['metro','other']);
export const idea=z.string().trim().min(3,'Describe your idea in at least 3 characters.').max(2000,'Use 2,000 characters or fewer.');
export const maxImage=4*1024*1024;
export const imageTypes=['image/jpeg','image/png','image/webp'] as const;
export const acceptImage=imageTypes.join(',');
export function imageError(file:File){
 if(!file.size||!imageTypes.some(t=>t===file.type))return 'Choose a JPG, PNG or WebP image.';
 if(file.size>maxImage)return 'Choose an image no larger than 4 MB.';
 return null;
}
export const deliverySchema=z.strictObject({
 name:displayName.min(2,'Enter your full name.'),
 email,
 phone:z.string().trim().max(24).refine(s=>/^(?:09\d{9}|\+639\d{9})$/.test(s.replace(/[ ()-]/g,'')),'Enter a Philippine mobile number beginning with 09 or +639.'),
 address:z.string().trim().min(5,'Enter a street address or barangay.').max(150),
 city:z.string().trim().min(2,'Enter your city or municipality.').max(100),
 province:z.string().trim().min(2,'Enter your province or region.').max(100),
 postal:z.string().trim().regex(/^\d{4}$/,'Enter a 4-digit Philippine postal code.'),
 zone,
});
export const issue=(error:z.ZodError,fallback:string)=>error.issues.find(i=>i.code==='custom'||i.message.startsWith('Enter')||i.message.startsWith('Choose')||i.message.startsWith('Use')||i.message.startsWith('Describe'))?.message??fallback;
