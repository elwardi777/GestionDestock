import React from 'react'
import { Link } from 'react-router-dom'
import { Box, Typography } from '@mui/material'

const linkSx = {
  color: 'rgba(255, 255, 255, 0.78)',
  textDecoration: 'none',
  fontSize: '0.9rem',
  transition: 'color 0.2s ease, transform 0.2s ease',
  display: 'inline-block',
  '&:hover': {
    color: '#20B65A',
    transform: 'translateX(2px)',
  },
}

const headingSx = {
  color: '#FFFFFF',
  fontSize: '0.95rem',
  fontWeight: 700,
  mb: 1.75,
  letterSpacing: '0.02em',
}

const ClientFooter: React.FC = () => (
  <Box
    component="footer"
    sx={{
      bgcolor: '#064E32',
      color: '#FFFFFF',
      pt: { xs: 5, md: 7 },
      pb: { xs: 3, md: 4 },
      borderTop: '1px solid rgba(255, 255, 255, 0.08)',
    }}
  >
    <Box
      className="shell"
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: '1fr',
          sm: 'repeat(2, minmax(0, 1fr))',
          md: '1.4fr 1fr 1fr 1fr',
        },
        gap: { xs: 4, md: 5 },
        pb: { xs: 4, md: 5 },
      }}
    >
      {/* Brand section */}
      <Box sx={{ textAlign: { xs: 'center', sm: 'left' } }}>
        <Box
          component="img"
          src="/logo.png"
          alt="DFL Fresh"
          sx={{
            height: { xs: 76, md: 92 },
            width: 'auto',
            objectFit: 'contain',
            display: 'inline-block',
            mb: 2,
            filter: 'drop-shadow(0 4px 12px rgba(0, 0, 0, 0.2))',
            transition: 'transform 0.3s ease, filter 0.3s ease',
            '&:hover': {
              transform: 'scale(1.04)',
              filter: 'drop-shadow(0 6px 18px rgba(32, 182, 90, 0.35))',
            },
          }}
        />
        <Typography sx={{ color: '#FFFFFF', fontWeight: 600, fontSize: '0.95rem', mb: 0.75 }}>
          Le goût du frais. La qualité à chaque panier.
        </Typography>
        <Typography sx={{ color: 'rgba(255, 255, 255, 0.72)', fontSize: '0.86rem', lineHeight: 1.6, maxWidth: 300, mx: { xs: 'auto', sm: 0 } }}>
          Vos fruits et légumes de saison, livrés directement chez vous.
        </Typography>
      </Box>

      {/* Boutique */}
      <Box>
        <Typography component="h3" sx={headingSx}>
          Boutique
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.1 }}>
          <Box component={Link} to="/produits?category=fruits" sx={linkSx}>Fruits</Box>
          <Box component={Link} to="/produits?category=legumes" sx={linkSx}>Légumes</Box>
          <Box component={Link} to="/produits?category=fruits-exotiques" sx={linkSx}>Fruits Exotiques</Box>
          <Box component={Link} to="/produits?category=herbes" sx={linkSx}>Herbes</Box>
          <Box component={Link} to="/produits?category=paniers-prets" sx={linkSx}>Paniers</Box>
        </Box>
      </Box>

      {/* Aide & Support */}
      <Box>
        <Typography component="h3" sx={headingSx}>
          Aide &amp; Support
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.1 }}>
          <Box component={Link} to="/profil" sx={linkSx}>Nous contacter</Box>
          <Box component={Link} to="/produits" sx={linkSx}>FAQ</Box>
          <Box component={Link} to="/mes-commandes" sx={linkSx}>Suivre ma commande</Box>
        </Box>
      </Box>

      {/* Mon compte */}
      <Box>
        <Typography component="h3" sx={headingSx}>
          Mon compte
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.1 }}>
          <Box component={Link} to="/profil" sx={linkSx}>Mon compte</Box>
          <Box component={Link} to="/mes-commandes" sx={linkSx}>Mes commandes</Box>
          <Box component={Link} to="/produits" sx={linkSx}>Mes favoris</Box>
          <Box component={Link} to="/profil" sx={linkSx}>Mes adresses</Box>
        </Box>
      </Box>
    </Box>

    {/* Footer Bottom */}
    <Box
      className="shell"
      sx={{
        pt: 3,
        borderTop: '1px solid rgba(255, 255, 255, 0.12)',
        display: 'flex',
        flexDirection: { xs: 'column', sm: 'row' },
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 1.5,
        color: 'rgba(255, 255, 255, 0.68)',
        fontSize: '0.82rem',
      }}
    >
      <span>© 2026 DFL Fresh. Tous droits réservés.</span>
      <Box sx={{ display: 'flex', gap: 2.5, flexWrap: 'wrap', justifyContent: 'center' }}>
        <Box component={Link} to="/profil" sx={{ ...linkSx, fontSize: '0.82rem' }}>
          Politique de confidentialité
        </Box>
        <Box component={Link} to="/profil" sx={{ ...linkSx, fontSize: '0.82rem' }}>
          Conditions d&apos;utilisation
        </Box>
      </Box>
    </Box>
  </Box>
)

export default ClientFooter
