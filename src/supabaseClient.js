import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://mlkvangvksqnkdnlykcz.supabase.co'
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1sa3Zhbmd2a3Nxbmtkbmx5a2N6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA1MzY0NjYsImV4cCI6MjEwNjExMjQ2Nn0.-bgPiZyAVa60rS3lgJAtnp4sOYJWo-hGUKIQgw8JXgk'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)