import type { ObjectId, OptionalId } from 'mongodb';

/**
 * Branch document as stored in MongoDB
 */
export interface BranchDocument {
  _id: ObjectId;
  code: string;
  name: string;
  region: string;
  address: string;
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
  createdBy: ObjectId | null;
}

export type NewBranchDocument = OptionalId<BranchDocument>;

/**
 * Branch DTO — ObjectIds serialized to strings
 */
export interface BranchDTO {
  id: string;
  code: string;
  name: string;
  region: string;
  address: string;
  status: 'active' | 'inactive';
  createdAt: string;
  updatedAt: string;
}

/**
 * Department / division document
 */
export interface DepartmentDocument {
  _id: ObjectId;
  branchId: ObjectId;
  branchName: string;
  name: string;
  divisionName: string;
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

export type NewDepartmentDocument = OptionalId<DepartmentDocument>;

export interface DepartmentDTO {
  id: string;
  branchId: string;
  branchName: string;
  name: string;
  divisionName: string;
  status: 'active' | 'inactive';
  createdAt: string;
  updatedAt: string;
}
