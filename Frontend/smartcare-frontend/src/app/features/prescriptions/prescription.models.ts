export interface ItemInput {medicationId:string;medicationName:string;dosage:string;frequency:string;durationDays:number;quantity:number;instructions:string}
export interface Item extends ItemInput{id:string}
export interface Prescription {id:string;reference:string;patientId:string;doctorId:string;appointmentId:string|null;status:string;issuedAt:string|null;validUntil:string|null;notes:string;createdAt:string;updatedAt:string;items:Item[]}
export interface History {oldStatus:string|null;newStatus:string;changedBy:string;changedAt:string}
export interface Verification {prescriptionId:string;reference:string;status:string;validUntil:string|null;issuedAndNotExpired:boolean}
export interface Dispensation {prescriptionId:string;reference:string;status:string;performedBy:string;dispensedAt:string;items:{medicationId:string;quantity:number}[];publicationStatus:string;publishedAt:string|null}
export const newItem=():ItemInput=>({medicationId:'',medicationName:'',dosage:'',frequency:'',durationDays:1,quantity:1,instructions:''});
