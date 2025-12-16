// // ...existing code...
// import { NextRequest, NextResponse } from "next/server";
// // changed code
// import pool from "@/lib/db";
// // ...existing code...
// export async function GET() {
//   let conn;
//   try {
//     conn = await pool.getConnection();
//     const [violations]: any = await conn.query(
//       "SELECT id, code, description, base_fine, category FROM violations ORDER BY category"
//     )

//     return NextResponse.json(
//       {
//         success: true,
//         violations,
//       },
//       { status: 200 }
//     );
//   } catch (error) {
//     console.error(error);
//     return NextResponse.json({ error: "Internal server error" }, { status: 500 });
//   } finally {
//     if (conn) conn.release();
//   }
// };