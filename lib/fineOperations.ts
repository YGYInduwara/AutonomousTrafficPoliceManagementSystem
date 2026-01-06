import connectDB from './db';
import Fine, { IFine } from '@/models/Fine';

/**
 * CREATE - Add a new fine
 */
<<<<<<< HEAD
export async function createFine(fineData: Omit<IFine, '_id' | 'createdAt' | 'updatedAt'>): Promise<{ fine: IFine; vault?: any }> {
=======
export async function createFine(fineData: Omit<IFine, '_id' | 'createdAt' | 'updatedAt'>): Promise<IFine> {
>>>>>>> origin/development
  try {
    await connectDB();

    const fine = new Fine({
      ...fineData,
      recorded_at: new Date(),
    });

    const savedFine = await fine.save();
<<<<<<< HEAD

    // Create Evidence Vault automatically
    const { createVault } = await import('./vaultOperations');
    try {
      // violation_id is likely an ID string or ObjectId, we need the name/type
      // But for now pass it as is or handle logic to get name
      const vault = await createVault(
        savedFine._id.toString(), // fineId
        savedFine.nic, // victimId (using NIC as victim ID for now)
        savedFine.officer_id.toString(), // policeId
        savedFine.violation_id?.toString() || savedFine.violation_code || 'Traffic Violation',
        savedFine.fine_amount,
        savedFine.location_address
      );

      // Update fine with vault reference if needed (optional, assuming loose coupling)

      return { fine: savedFine, vault };
    } catch (vaultError) {
      console.error('Failed to create vault for fine:', vaultError);
      // Return fine anyway, vault creation failure shouldn't block fine issuance
      // logic could be added to retry vault creation later
      return { fine: savedFine };
    }
=======
    return savedFine;
>>>>>>> origin/development
  } catch (error) {
    console.error('Error creating fine:', error);
    throw error;
  }
}

/**
 * READ - Get fine by ID
 */
export async function getFineById(id: string): Promise<IFine | null> {
  try {
    await connectDB();
<<<<<<< HEAD
    const fine = await Fine.findById(id).populate('violation_id').populate('officer_id').lean() as unknown as IFine;
=======
    const fine = await Fine.findById(id).populate('violation_id').populate('officer_id').lean();
>>>>>>> origin/development
    return fine;
  } catch (error) {
    console.error('Error fetching fine:', error);
    throw error;
  }
}

/**
 * READ - Get all fines with optional filters
 */
export async function getAllFines(filters?: {
  status?: string;
  vehicle_number?: string;
  nic?: string;
  officer_id?: string;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  skip?: number;
}): Promise<{ fines: IFine[]; total: number }> {
  try {
    await connectDB();

    const query: any = {};

    if (filters?.status) {
      query.status = filters.status;
    }

    if (filters?.vehicle_number) {
      query.vehicle_number = { $regex: filters.vehicle_number, $options: 'i' };
    }

    if (filters?.nic) {
      query.nic = filters.nic;
    }

    if (filters?.officer_id) {
      query.officer_id = filters.officer_id;
    }

    if (filters?.startDate || filters?.endDate) {
      query.recorded_at = {};
      if (filters?.startDate) {
        query.recorded_at.$gte = filters.startDate;
      }
      if (filters?.endDate) {
        query.recorded_at.$lte = filters.endDate;
      }
    }

    const limit = filters?.limit || 50;
    const skip = filters?.skip || 0;

    const fines = await Fine.find(query)
      .populate('violation_id')
      .populate('officer_id')
      .sort({ recorded_at: -1 })
      .limit(limit)
      .skip(skip)
      .lean();

    const total = await Fine.countDocuments(query);

    return { fines, total };
  } catch (error) {
    console.error('Error fetching fines:', error);
    throw error;
  }
}

/**
 * READ - Get fines by vehicle number
 */
export async function getFinesByVehicle(vehicle_number: string): Promise<IFine[]> {
  try {
    await connectDB();
    const fines = await Fine.find({ vehicle_number: vehicle_number.toUpperCase() })
      .populate('violation_id')
      .populate('officer_id')
      .sort({ recorded_at: -1 })
      .lean();
    return fines;
  } catch (error) {
    console.error('Error fetching fines by vehicle:', error);
    throw error;
  }
}

/**
 * READ - Get fines by NIC number
 */
export async function getFinesByNIC(nic: string): Promise<IFine[]> {
  try {
    await connectDB();
    const fines = await Fine.find({ nic })
      .populate('violation_id')
      .populate('officer_id')
      .sort({ recorded_at: -1 })
      .lean();
    return fines;
  } catch (error) {
    console.error('Error fetching fines by NIC:', error);
    throw error;
  }
}

/**
 * READ - Get fines issued by a specific officer
 */
export async function getFinesByOfficer(officer_id: string): Promise<IFine[]> {
  try {
    await connectDB();
    const fines = await Fine.find({ officer_id })
      .populate('violation_id')
      .populate('officer_id')
      .sort({ recorded_at: -1 })
      .lean();
    return fines;
  } catch (error) {
    console.error('Error fetching fines by officer:', error);
    throw error;
  }
}

/**
 * UPDATE - Update fine status
 */
export async function updateFineStatus(
  id: string,
  status: 'issued' | 'pending' | 'paid' | 'appealed' | 'cancelled'
): Promise<IFine | null> {
  try {
    await connectDB();

    const updateData: any = { status };

    if (status === 'paid') {
      updateData.paid_at = new Date();
    }

    const fine = await Fine.findByIdAndUpdate(id, updateData, {
      new: true,
    });

    return fine;
  } catch (error) {
    console.error('Error updating fine status:', error);
    throw error;
  }
}

/**
 * UPDATE - Update fine details
 */
export async function updateFine(
  id: string,
  updateData: Partial<Omit<IFine, '_id' | 'recorded_at' | 'officer_id'>>
): Promise<IFine | null> {
  try {
    await connectDB();

    const fine = await Fine.findByIdAndUpdate(id, updateData, {
      new: true,
    });

    return fine;
  } catch (error) {
    console.error('Error updating fine:', error);
    throw error;
  }
}

/**
 * DELETE - Delete a fine
 */
export async function deleteFine(id: string): Promise<boolean> {
  try {
    await connectDB();
    const result = await Fine.deleteOne({ _id: id });
    return result.deletedCount > 0;
  } catch (error) {
    console.error('Error deleting fine:', error);
    throw error;
  }
}

/**
 * GET - Statistics for fines
 */
export async function getFineStatistics(filters?: {
  startDate?: Date;
  endDate?: Date;
  officer_id?: string;
}): Promise<{
  totalFines: number;
  totalAmount: number;
  paidFines: number;
  pendingFines: number;
  averageAmount: number;
}> {
  try {
    await connectDB();

    const query: any = {};

    if (filters?.startDate || filters?.endDate) {
      query.recorded_at = {};
      if (filters?.startDate) {
        query.recorded_at.$gte = filters.startDate;
      }
      if (filters?.endDate) {
        query.recorded_at.$lte = filters.endDate;
      }
    }

    if (filters?.officer_id) {
      query.officer_id = filters.officer_id;
    }

    const fines = await Fine.find(query).lean();

    const totalFines = fines.length;
    const totalAmount = fines.reduce((sum, fine) => sum + fine.fine_amount, 0);
    const paidFines = fines.filter((fine) => fine.status === 'paid').length;
    const pendingFines = fines.filter((fine) => fine.status === 'issued' || fine.status === 'pending').length;

    return {
      totalFines,
      totalAmount,
      paidFines,
      pendingFines,
      averageAmount: totalFines > 0 ? Math.round(totalAmount / totalFines) : 0,
    };
  } catch (error) {
    console.error('Error fetching fine statistics:', error);
    throw error;
  }
}

/**
 * GET - Recent fines (last N fines)
 */
export async function getRecentFines(limit: number = 10): Promise<IFine[]> {
  try {
    await connectDB();
    const fines = await Fine.find()
      .populate('violation_id')
      .populate('officer_id')
      .sort({ recorded_at: -1 })
      .limit(limit)
      .lean();
    return fines;
  } catch (error) {
    console.error('Error fetching recent fines:', error);
    throw error;
  }
}

/**
 * GET - Fines by status
 */
export async function getFinesByStatus(status: 'issued' | 'pending' | 'paid' | 'appealed' | 'cancelled'): Promise<IFine[]> {
  try {
    await connectDB();
    const fines = await Fine.find({ status })
      .populate('violation_id')
      .populate('officer_id')
      .sort({ recorded_at: -1 })
      .lean();
    return fines;
  } catch (error) {
    console.error('Error fetching fines by status:', error);
    throw error;
  }
}
