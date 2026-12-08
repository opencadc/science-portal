import { Box, CircularProgress } from '@mui/material';

/** Shown while a portal page segment loads during navigation. */
export default function PortalLoading() {
  return (
    <Box
      component="main"
      aria-busy="true"
      aria-label="Loading"
      sx={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', py: 10 }}
    >
      <CircularProgress />
    </Box>
  );
}
