export interface Event {
  id: string;
  bolsa_id: string;
  title: string;
  description: string | null;
  event_date: string;
  created_by: string;
  created_at: string;
}

export interface File {
  id: string;
  event_id: string;
  kind: 'photo' | 'pdf';
  original_name: string;
  mime_type: string;
  size_bytes: number;
  storage_path: string;
  created_by: string;
  created_at: string;
}

export interface AttendanceList {
  id: string;
  event_id: string;
  title: string;
  list_date: string;
  total_people: number;
  created_by: string;
  created_at: string;
}

export interface AttendancePerson {
  id: string;
  attendance_list_id: string;
  person_name: string;
  created_at: string;
}






