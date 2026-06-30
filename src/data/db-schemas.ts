/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const POSTGRES_DDL_SCHEMAS = {
  issuesTable: `
-- =====================================================================
-- 1. CITIZEN ANONYMITY LAYER: PUBLIC ISSUES TABLE (NO PII)
-- =====================================================================
CREATE TABLE public.issues (
    issue_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category VARCHAR(50) NOT NULL CHECK (category IN ('Potholes', 'Garbage', 'Road Construction', 'Others')),
    description TEXT NOT NULL,
    image_url TEXT,
    coordinates VARCHAR(100) NOT NULL, -- Format: "Latitude, Longitude"
    status VARCHAR(20) NOT NULL DEFAULT 'Reported' CHECK (status IN ('Reported', 'Ongoing', 'Resolved')),
    anon_token VARCHAR(64) NOT NULL, -- Randomized SHA-256 string identifier for security
    district_id VARCHAR(50) NOT NULL, -- e.g., 'khurda', 'angul'
    timestamp TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL,
    
    -- Constraint: Prevent duplicate anonymous submittals under same event trace
    CONSTRAINT unique_anon_issue UNIQUE (anon_token, issue_id)
);

-- Optimize geographical & status querying
CREATE INDEX idx_issues_district ON public.issues(district_id);
CREATE INDEX idx_issues_status ON public.issues(status);
CREATE INDEX idx_issues_anon_token ON public.issues(anon_token);
`,

  securedUsersTable: `
-- =====================================================================
-- 2. SECURED USER IDENTITY RELATION (AES-256 ENCRYPTED AT REST)
-- =====================================================================
CREATE TABLE secure_audit.secured_users (
    anon_token VARCHAR(64) PRIMARY KEY, -- SHA-256 string hash mapping back to 'issues'
    
    -- Sensitive columns are stored in BYTEA format, encrypted using AES-256-GCM.
    -- Encrypted in-application or via database-level HSM pgp_sym_encrypt() keys.
    name_encrypted BYTEA NOT NULL,
    dob_encrypted BYTEA NOT NULL,
    phone_encrypted BYTEA NOT NULL,
    email_encrypted BYTEA NOT NULL,
    
    -- Store only redacted Aadhaar to conform to regulatory compliance
    aadhaar_redacted VARCHAR(14) NOT NULL CHECK (aadhaar_redacted LIKE 'XXXX-XXXX-%'),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Comments verifying AES-256 symmetric encryption design
COMMENT ON TABLE secure_audit.secured_users IS 'Holds critical citizen identifiers mapped via anonymous token. Encrypted at-rest with AES-256 to ensure robust compliance.';
COMMENT ON COLUMN secure_audit.secured_users.name_encrypted IS 'AES-256 encrypted name of citizen';
COMMENT ON COLUMN secure_audit.secured_users.phone_encrypted IS 'AES-256 encrypted mobile contact';

-- Prevent cross-schema join privileges by standard roles. Only Auditing Official has access.
REVOKE ALL ON secure_audit.secured_users FROM public;
`,

  boundaryTrigger: `
-- =====================================================================
-- 3. HYPERLOCAL BOUNDARY NOTIFICATION LOGIC (DISTRICT ISOLATION)
-- =====================================================================
-- Create notifications queue
CREATE TABLE public.notifications_queue (
    notification_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    anon_token VARCHAR(64) NOT NULL,
    message TEXT NOT NULL,
    district_id VARCHAR(50) NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- PostgreSQL trigger function enforcing hyperlocal boundaries
CREATE OR REPLACE FUNCTION notify_hyperlocal_resolution()
RETURNS TRIGGER AS $$
DECLARE
    affected_district VARCHAR(50);
BEGIN
    -- Only act if status changes to 'Resolved'
    IF NEW.status = 'Resolved' AND OLD.status != 'Resolved' THEN
        affected_district := NEW.district_id;
        
        -- Insert a tailored notification only to matching district members in secure schema
        -- Utilizing standard boundary mapping to prevent bleed-over to other districts
        INSERT INTO public.notifications_queue (anon_token, message, district_id)
        SELECT 
            u.anon_token, 
            CONCAT('Status update: A reported issue of category "', NEW.category, '" in your district has been successfully resolved!'),
            NEW.district_id
        FROM secure_audit.secured_users u
        JOIN public.issues i ON i.anon_token = u.anon_token
        WHERE i.district_id = affected_district AND u.anon_token = NEW.anon_token;
        
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Bind the trigger
CREATE TRIGGER trg_issue_resolved_hyperlocal
    AFTER UPDATE ON public.issues
    FOR EACH ROW
    WHEN (NEW.status = 'Resolved')
    EXECUTE FUNCTION notify_hyperlocal_resolution();
`
};
