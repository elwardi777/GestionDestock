import React, { useState } from 'react'
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Container,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Typography,
} from '@mui/material'
import {
  ChevronDown,
  Headset,
  HelpCircle,
  Leaf,
  Mail,
  MapPin,
  Phone,
  Send,
} from 'lucide-react'
import { api } from '../../../services/api'
import { useAuth } from '../../../contexts/AuthContext'
import { useToast } from '../../../components/notifications/ToastProvider'

const UI = {
  primary: '#064E36',
  secondary: '#16834B',
  lightGreen: '#E8F5ED',
  white: '#FFFFFF',
  bg: '#F7FAF8',
  border: '#E5EBE7',
  textPrimary: '#172B24',
  textSecondary: '#5F6B65',
}

const REQUEST_TYPES = [
  'Information sur les produits',
  'Commande et livraison',
  'Réclamation',
  'Partenariat',
  'Autre',
]

const FAQ_ITEMS = [
  {
    question: 'Comment passer une commande ?',
    answer:
      'Parcourez notre catalogue de fruits et légumes frais, ajoutez vos articles au panier, puis cliquez sur « Commander » pour renseigner votre adresse de livraison et confirmer votre commande.',
  },
  {
    question: 'Quels sont les délais de livraison ?',
    answer:
      'Les commandes passées avant 14h sont généralement livrées le jour même ou sous 24h selon votre ville et votre quartier. La livraison est gratuite dès 200 DH d’achat.',
  },
  {
    question: 'Comment suivre ma commande ?',
    answer:
      'Connectez-vous à votre espace « Mon compte » puis ouvrez la section « Mes Commandes » pour consulter le statut en temps réel et les détails de votre livraison.',
  },
  {
    question: 'Comment contacter le service client ?',
    answer:
      'Vous pouvez nous joindre directement par téléphone au +212 5 22 00 00 00, par email à contact@dflfresh.ma, ou via le formulaire de contact ci-dessus.',
  },
]

const ContactPage: React.FC = () => {
  const { user } = useAuth()
  const { showToast } = useToast()

  const [form, setForm] = useState({
    fullName: user?.full_name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    subject: '',
    requestType: REQUEST_TYPES[0],
    message: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  const validate = () => {
    const nextErrors: Record<string, string> = {}
    if (!form.fullName.trim()) {
      nextErrors.fullName = 'Le nom complet est requis.'
    }
    if (!form.email.trim()) {
      nextErrors.email = "L'adresse email est requise."
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = "L'adresse email n'est pas valide."
    }
    if (!form.subject.trim()) {
      nextErrors.subject = 'Le sujet est requis.'
    }
    if (!form.message.trim() || form.message.trim().length < 10) {
      nextErrors.message = 'Veuillez saisir un message d’au moins 10 caractères.'
    }
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setSubmitting(true)
    try {
      await api.post('/contact', {
        full_name: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        subject: form.subject.trim(),
        request_type: form.requestType,
        message: form.message.trim(),
      })
      showToast({
        type: 'success',
        title: 'Message envoyé',
        message: 'Merci ! Notre équipe vous répondra dans les plus brefs délais.',
      })
      setForm((prev) => ({ ...prev, subject: '', message: '' }))
      setErrors({})
    } catch (err: any) {
      showToast({
        type: 'error',
        title: "Échec de l'envoi",
        message:
          err?.response?.data?.detail ||
          "Impossible d'envoyer votre message pour le moment. Veuillez nous contacter par téléphone ou email.",
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Box sx={{ bgcolor: UI.bg, minHeight: '80vh', pb: { xs: 6, md: 8 } }}>
      {/* Hero Section */}
      <Box
        sx={{
          background: 'linear-gradient(180deg, #E8F5ED 0%, #F4FAF6 55%, #FFFFFF 100%)',
          borderBottom: `1px solid ${UI.border}`,
          py: { xs: 4, md: 5.5 },
          minHeight: { md: 410 },
          display: 'flex',
          alignItems: 'center',
          mb: { xs: 3.5, md: 5 },
          position: 'relative',
          overflow: 'hidden',
          '@keyframes dflHeroFloat': {
            '0%, 100%': { transform: 'translateY(0px)' },
            '50%': { transform: 'translateY(-6px)' },
          },
          '@media (prefers-reduced-motion: reduce)': {
            '& *': { animation: 'none !important', transition: 'none !important' },
          },
        }}
      >
        {/* Subtle organic background shapes */}
        <Box
          aria-hidden="true"
          sx={{
            position: 'absolute',
            top: -80,
            right: -60,
            width: 300,
            height: 300,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(32, 182, 90, 0.12) 0%, transparent 70%)',
            pointerEvents: 'none',
          }}
        />
        <Box
          aria-hidden="true"
          sx={{
            position: 'absolute',
            bottom: -90,
            left: -70,
            width: 260,
            height: 260,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(6, 78, 54, 0.06) 0%, transparent 70%)',
            pointerEvents: 'none',
          }}
        />

        <Container maxWidth="lg" sx={{ position: 'relative', zIndex: 1 }}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: '1.85fr 1fr' },
              alignItems: 'center',
              gap: { xs: 3.5, md: 5 },
            }}
          >
            {/* Left Side (65%) */}
            <Box sx={{ textAlign: { xs: 'center', md: 'left' } }}>
              <Box
                sx={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 1,
                  px: 1.75,
                  py: 0.7,
                  borderRadius: '999px',
                  bgcolor: UI.white,
                  border: `1px solid ${UI.border}`,
                  color: UI.primary,
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  mb: 2,
                }}
              >
                <Headset size={15} color="#20B65A" />
                <span>SERVICE CLIENT DFL FRESH</span>
              </Box>

              <Typography
                component="h1"
                sx={{
                  fontWeight: 800,
                  color: '#064E36',
                  fontSize: { xs: '2.1rem', sm: '2.75rem', md: '3.45rem' },
                  lineHeight: 1.1,
                  letterSpacing: '-0.025em',
                  mb: 2,
                }}
              >
                Parlons de{' '}
                <Box component="span" sx={{ color: '#20B65A' }}>
                  vos besoins
                </Box>
                .
              </Typography>

              <Typography
                sx={{
                  color: UI.textSecondary,
                  fontSize: { xs: '1rem', sm: '1.125rem', md: '1.2rem' },
                  lineHeight: 1.65,
                  maxWidth: { xs: '100%', md: 560 },
                  mx: { xs: 'auto', md: 0 },
                  mb: 3,
                }}
              >
                Une question, une commande ou besoin d&apos;aide ? Notre équipe est là pour vous accompagner.
              </Typography>

              <Box
                sx={{
                  display: 'flex',
                  flexDirection: { xs: 'column', sm: 'row' },
                  alignItems: 'center',
                  justifyContent: { xs: 'center', md: 'flex-start' },
                  gap: 1.5,
                  mb: 2,
                }}
              >
                <Button
                  variant="contained"
                  startIcon={<Mail size={18} />}
                  onClick={() => {
                    document.getElementById('contact-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }}
                  sx={{
                    width: { xs: '100%', sm: 'auto' },
                    height: 48,
                    px: 3.25,
                    borderRadius: '12px',
                    bgcolor: '#064E36',
                    color: '#FFFFFF',
                    textTransform: 'none',
                    fontWeight: 700,
                    fontSize: '0.95rem',
                    boxShadow: '0 6px 18px rgba(6, 78, 54, 0.18)',
                    transition: 'all 0.2s ease',
                    '&:hover': {
                      bgcolor: '#20B65A',
                      transform: 'translateY(-1px)',
                      boxShadow: '0 8px 22px rgba(32, 182, 90, 0.28)',
                    },
                  }}
                >
                  Nous écrire
                </Button>

                <Button
                  component="a"
                  href="tel:+212522000000"
                  variant="outlined"
                  startIcon={<Phone size={18} />}
                  sx={{
                    width: { xs: '100%', sm: 'auto' },
                    height: 48,
                    px: 3.25,
                    borderRadius: '12px',
                    borderColor: '#064E36',
                    color: '#064E36',
                    bgcolor: UI.white,
                    textTransform: 'none',
                    fontWeight: 700,
                    fontSize: '0.95rem',
                    transition: 'all 0.2s ease',
                    '&:hover': {
                      borderColor: '#20B65A',
                      bgcolor: '#E8F5ED',
                      color: '#064E36',
                      transform: 'translateY(-1px)',
                    },
                  }}
                >
                  Nous appeler
                </Button>
              </Box>

              <Typography variant="caption" sx={{ color: UI.textSecondary, fontWeight: 500, display: 'block' }}>
                Nous sommes à votre écoute.
              </Typography>
            </Box>

            {/* Right Side (35%) */}
            <Box
              sx={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                mx: 'auto',
                width: { xs: 220, sm: 260, md: '100%' },
                maxWidth: 340,
              }}
            >
              <Box
                sx={{
                  width: { xs: 210, sm: 250, md: 310 },
                  height: { xs: 210, sm: 250, md: 310 },
                  borderRadius: '38% 62% 55% 45% / 44% 38% 62% 56%',
                  background: 'radial-gradient(circle at 35% 35%, #FFFFFF 0%, #E8F5ED 72%, #D7EFE0 100%)',
                  border: '1px solid rgba(6, 78, 54, 0.08)',
                  boxShadow: '0 16px 38px rgba(6, 78, 54, 0.10)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  p: 2.5,
                  transition: 'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.35s ease, border-color 0.35s ease',
                  '& img': {
                    transition: 'transform 0.4s cubic-bezier(0.22, 1, 0.36, 1)',
                  },
                  '&:hover': {
                    transform: 'translateY(-4px) scale(1.03)',
                    borderColor: 'rgba(32, 182, 90, 0.35)',
                    boxShadow: '0 22px 48px rgba(32, 182, 90, 0.18)',
                    '& img': {
                      transform: 'scale(1.07) rotate(-2deg)',
                    },
                  },
                }}
              >
                <img
                  src="/store-assets/legumes-removebg-preview.png"
                  alt="Fruits et légumes frais DFL Fresh"
                  style={{ width: '88%', height: '88%', objectFit: 'contain' }}
                />
              </Box>

              {/* Floating badge: 100% Fraîcheur (desktop only) */}
              <Box
                sx={{
                  display: { xs: 'none', md: 'inline-flex' },
                  position: 'absolute',
                  top: 18,
                  left: -8,
                  alignItems: 'center',
                  gap: 0.75,
                  px: 1.5,
                  py: 0.75,
                  borderRadius: '999px',
                  bgcolor: UI.white,
                  border: `1px solid ${UI.border}`,
                  boxShadow: '0 8px 20px rgba(6, 78, 54, 0.10)',
                  color: '#064E36',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  animation: 'dflHeroFloat 5s ease-in-out infinite',
                }}
              >
                <Leaf size={14} color="#20B65A" />
                <span>100% Fraîcheur</span>
              </Box>

              {/* Floating headset icon (desktop only) */}
              <Box
                aria-hidden="true"
                sx={{
                  display: { xs: 'none', md: 'flex' },
                  position: 'absolute',
                  bottom: 22,
                  right: 4,
                  width: 46,
                  height: 46,
                  borderRadius: '14px',
                  bgcolor: '#20B65A',
                  color: '#FFFFFF',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 10px 22px rgba(32, 182, 90, 0.28)',
                  animation: 'dflHeroFloat 6s ease-in-out 0.8s infinite',
                }}
              >
                <Headset size={22} />
              </Box>
            </Box>
          </Box>
        </Container>
      </Box>

      <Container maxWidth="lg">
        {/* 3 Contact Information Cards */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' },
            gap: 2.25,
            mb: { xs: 4, md: 5 },
          }}
        >
          <Card
            elevation={0}
            sx={{
              bgcolor: UI.white,
              border: `1px solid ${UI.border}`,
              borderRadius: '18px',
              boxShadow: '0 2px 12px rgba(6, 78, 54, 0.04)',
            }}
          >
            <CardContent sx={{ p: 2.5, display: 'flex', alignItems: 'flex-start', gap: 1.75 }}>
              <Box
                sx={{
                  width: 44,
                  height: 44,
                  borderRadius: '12px',
                  bgcolor: UI.lightGreen,
                  color: UI.secondary,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Phone size={20} />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, color: UI.textPrimary }}>
                  Téléphone
                </Typography>
                <Typography variant="body2" sx={{ color: UI.textSecondary, mb: 0.75 }}>
                  Contactez-nous directement.
                </Typography>
                <Typography
                  component="a"
                  href="tel:+212522000000"
                  sx={{
                    color: UI.primary,
                    fontWeight: 700,
                    fontSize: '0.92rem',
                    textDecoration: 'none',
                    '&:hover': { textDecoration: 'underline', color: UI.secondary },
                  }}
                >
                  +212 5 22 00 00 00
                </Typography>
              </Box>
            </CardContent>
          </Card>

          <Card
            elevation={0}
            sx={{
              bgcolor: UI.white,
              border: `1px solid ${UI.border}`,
              borderRadius: '18px',
              boxShadow: '0 2px 12px rgba(6, 78, 54, 0.04)',
            }}
          >
            <CardContent sx={{ p: 2.5, display: 'flex', alignItems: 'flex-start', gap: 1.75 }}>
              <Box
                sx={{
                  width: 44,
                  height: 44,
                  borderRadius: '12px',
                  bgcolor: UI.lightGreen,
                  color: UI.secondary,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Mail size={20} />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, color: UI.textPrimary }}>
                  Email
                </Typography>
                <Typography variant="body2" sx={{ color: UI.textSecondary, mb: 0.75 }}>
                  Envoyez-nous votre demande.
                </Typography>
                <Typography
                  component="a"
                  href="mailto:contact@dflfresh.ma"
                  sx={{
                    color: UI.primary,
                    fontWeight: 700,
                    fontSize: '0.92rem',
                    textDecoration: 'none',
                    overflowWrap: 'anywhere',
                    '&:hover': { textDecoration: 'underline', color: UI.secondary },
                  }}
                >
                  contact@dflfresh.ma
                </Typography>
              </Box>
            </CardContent>
          </Card>

          <Card
            elevation={0}
            sx={{
              bgcolor: UI.white,
              border: `1px solid ${UI.border}`,
              borderRadius: '18px',
              boxShadow: '0 2px 12px rgba(6, 78, 54, 0.04)',
            }}
          >
            <CardContent sx={{ p: 2.5, display: 'flex', alignItems: 'flex-start', gap: 1.75 }}>
              <Box
                sx={{
                  width: 44,
                  height: 44,
                  borderRadius: '12px',
                  bgcolor: UI.lightGreen,
                  color: UI.secondary,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <MapPin size={20} />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, color: UI.textPrimary }}>
                  Adresse
                </Typography>
                <Typography variant="body2" sx={{ color: UI.textSecondary, mb: 0.75 }}>
                  Retrouvez notre emplacement.
                </Typography>
                <Typography variant="body2" sx={{ color: UI.primary, fontWeight: 700, fontSize: '0.92rem' }}>
                  Casablanca, Maroc
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Box>

        {/* Contact Form & FAQ Grid */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', lg: '1.25fr 0.9fr' },
            gap: 3,
            alignItems: 'start',
          }}
        >
          {/* Contact Form */}
          <Card
            id="contact-form"
            elevation={0}
            sx={{
              bgcolor: UI.white,
              border: `1px solid ${UI.border}`,
              borderRadius: '18px',
              boxShadow: '0 2px 12px rgba(6, 78, 54, 0.04)',
            }}
          >
            <CardContent sx={{ p: { xs: 2.25, sm: 3.5 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 0.75 }}>
                <Leaf size={20} color={UI.secondary} />
                <Typography variant="h6" sx={{ fontWeight: 700, color: UI.textPrimary }}>
                  Envoyez-nous un message
                </Typography>
              </Box>
              <Typography variant="body2" sx={{ color: UI.textSecondary, mb: 3 }}>
                Remplissez le formulaire ci-dessous et nous vous répondrons rapidement.
              </Typography>

              <form onSubmit={handleSubmit} noValidate>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                    gap: 2,
                    mb: 2,
                  }}
                >
                  <TextField
                    label="Nom complet *"
                    value={form.fullName}
                    onChange={(e) => {
                      setForm({ ...form, fullName: e.target.value })
                      if (errors.fullName) setErrors({ ...errors, fullName: '' })
                    }}
                    error={Boolean(errors.fullName)}
                    helperText={errors.fullName}
                    fullWidth
                  />
                  <TextField
                    label="Adresse email *"
                    type="email"
                    value={form.email}
                    onChange={(e) => {
                      setForm({ ...form, email: e.target.value })
                      if (errors.email) setErrors({ ...errors, email: '' })
                    }}
                    error={Boolean(errors.email)}
                    helperText={errors.email}
                    fullWidth
                  />
                </Box>

                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                    gap: 2,
                    mb: 2,
                  }}
                >
                  <TextField
                    label="Téléphone"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    fullWidth
                  />
                  <FormControl fullWidth>
                    <InputLabel>Type de demande</InputLabel>
                    <Select
                      value={form.requestType}
                      label="Type de demande"
                      onChange={(e) => setForm({ ...form, requestType: e.target.value })}
                    >
                      {REQUEST_TYPES.map((type) => (
                        <MenuItem key={type} value={type}>
                          {type}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Box>

                <TextField
                  label="Sujet *"
                  value={form.subject}
                  onChange={(e) => {
                    setForm({ ...form, subject: e.target.value })
                    if (errors.subject) setErrors({ ...errors, subject: '' })
                  }}
                  error={Boolean(errors.subject)}
                  helperText={errors.subject}
                  fullWidth
                  sx={{ mb: 2 }}
                />

                <TextField
                  label="Message *"
                  multiline
                  rows={4}
                  value={form.message}
                  onChange={(e) => {
                    setForm({ ...form, message: e.target.value })
                    if (errors.message) setErrors({ ...errors, message: '' })
                  }}
                  error={Boolean(errors.message)}
                  helperText={errors.message}
                  fullWidth
                  sx={{ mb: 2.5 }}
                />

                <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                  <Button
                    type="submit"
                    variant="contained"
                    disabled={submitting}
                    startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : <Send size={16} />}
                    sx={{
                      width: { xs: '100%', sm: 'auto' },
                      height: 46,
                      px: 3.5,
                      borderRadius: '12px',
                      bgcolor: UI.primary,
                      textTransform: 'none',
                      fontWeight: 700,
                      fontSize: '0.95rem',
                      boxShadow: 'none',
                      '&:hover': { bgcolor: UI.secondary, boxShadow: 'none' },
                    }}
                  >
                    {submitting ? 'Envoi en cours...' : 'Envoyer le message'}
                  </Button>
                </Box>
              </form>
            </CardContent>
          </Card>

          {/* FAQ Section */}
          <Card
            elevation={0}
            sx={{
              bgcolor: UI.white,
              border: `1px solid ${UI.border}`,
              borderRadius: '18px',
              boxShadow: '0 2px 12px rgba(6, 78, 54, 0.04)',
            }}
          >
            <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 0.75 }}>
                <HelpCircle size={20} color={UI.secondary} />
                <Typography variant="h6" sx={{ fontWeight: 700, color: UI.textPrimary }}>
                  Questions fréquentes
                </Typography>
              </Box>
              <Typography variant="body2" sx={{ color: UI.textSecondary, mb: 2.5 }}>
                Retrouvez les réponses aux questions les plus courantes.
              </Typography>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {FAQ_ITEMS.map((item, idx) => (
                  <Accordion
                    key={idx}
                    disableGutters
                    elevation={0}
                    sx={{
                      border: `1px solid ${UI.border}`,
                      borderRadius: '12px !important',
                      overflow: 'hidden',
                      '&::before': { display: 'none' },
                    }}
                  >
                    <AccordionSummary
                      expandIcon={<ChevronDown size={18} color={UI.primary} />}
                      sx={{
                        px: 2,
                        py: 0.5,
                        '&.Mui-expanded': { bgcolor: UI.lightGreen },
                      }}
                    >
                      <Typography variant="body2" sx={{ fontWeight: 700, color: UI.textPrimary }}>
                        {item.question}
                      </Typography>
                    </AccordionSummary>
                    <AccordionDetails sx={{ px: 2, py: 1.5, bgcolor: UI.white }}>
                      <Typography variant="body2" sx={{ color: UI.textSecondary, lineHeight: 1.65 }}>
                        {item.answer}
                      </Typography>
                    </AccordionDetails>
                  </Accordion>
                ))}
              </Box>
            </CardContent>
          </Card>
        </Box>
      </Container>
    </Box>
  )
}

export default ContactPage

