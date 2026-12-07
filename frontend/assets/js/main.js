document.addEventListener('DOMContentLoaded', () => {
    const apiBase = window.CCA_CONFIG?.API_BASE_URL || '';

    // 1. Dynamic footer year
    const yearEl = document.getElementById('current-year');
    if (yearEl) {
        yearEl.textContent = String(new Date().getFullYear());
    }

    // 2. Mobile menu toggle
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const mobileMenu = document.getElementById('mobile-menu');
    const openIcon = document.getElementById('menu-icon-open');
    const closeIcon = document.getElementById('menu-icon-close');
    const mobileNavLinks = document.querySelectorAll('.mobile-nav-link');

    const setMobileMenuState = (isOpen) => {
        if (!mobileMenuBtn || !mobileMenu || !openIcon || !closeIcon) return;
        mobileMenu.classList.toggle('hidden', !isOpen);
        openIcon.classList.toggle('hidden', isOpen);
        closeIcon.classList.toggle('hidden', !isOpen);
        mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
    };

    if (mobileMenuBtn && mobileMenu) {
        mobileMenuBtn.addEventListener('click', () => {
            const isCurrentlyOpen = !mobileMenu.classList.contains('hidden');
            setMobileMenuState(!isCurrentlyOpen);
        });

        mobileNavLinks.forEach((link) => {
            link.addEventListener('click', () => setMobileMenuState(false));
        });

        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && !mobileMenu.classList.contains('hidden')) {
                setMobileMenuState(false);
                mobileMenuBtn.focus();
            }
        });
    }

    // 3. Active desktop nav highlighting on scroll
    const navLinks = Array.from(document.querySelectorAll('header nav .nav-link'));
    const observedSections = navLinks
        .map((link) => {
            const id = link.getAttribute('href')?.slice(1);
            const section = id ? document.getElementById(id) : null;
            return section ? { link, section } : null;
        })
        .filter(Boolean);

    if (observedSections.length > 0 && 'IntersectionObserver' in window) {
        const setActiveLink = (activeLink) => {
            navLinks.forEach((link) => {
                const isActive = link === activeLink;
                link.classList.toggle('nav-link-active', isActive);
                if (isActive) {
                    link.setAttribute('aria-current', 'location');
                } else {
                    link.removeAttribute('aria-current');
                }
            });
        };

        const observer = new IntersectionObserver(
            (entries) => {
                const visible = entries
                    .filter((entry) => entry.isIntersecting)
                    .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
                if (visible.length > 0) {
                    const match = observedSections.find((item) => item.section === visible[0].target);
                    if (match) setActiveLink(match.link);
                }
            },
            { rootMargin: '-25% 0px -55% 0px', threshold: [0.1, 0.35] }
        );

        observedSections.forEach(({ section }) => observer.observe(section));
    }

    // 4. Curriculum module filter
    const filterBtns = document.querySelectorAll('.module-filter-btn');
    const curriculumCards = document.querySelectorAll('.curriculum-card');

    filterBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            const selected = btn.getAttribute('data-module');
            const isSingle = selected !== 'all';

            filterBtns.forEach((item) => {
                const active = item === btn;
                item.setAttribute('aria-pressed', String(active));
                item.classList.toggle('bg-navy-900', active);
                item.classList.toggle('text-white', active);
                item.classList.toggle('shadow-sm', active);
                item.classList.toggle('bg-white', !active);
                item.classList.toggle('text-slate-600', !active);
                item.classList.toggle('border', !active);
                item.classList.toggle('border-slate-200', !active);
            });

            curriculumCards.forEach((card) => {
                const cardId = card.getAttribute('data-module-id');
                const show = !isSingle || selected === cardId;
                card.classList.toggle('hidden', !show);
                card.classList.toggle('md:col-span-2', isSingle && show);
                card.classList.toggle('max-w-3xl', isSingle && show);
                card.classList.toggle('mx-auto', isSingle && show);
                card.classList.toggle('w-full', isSingle && show);
                if (show) {
                    card.classList.remove('card-reveal');
                    void card.offsetWidth;
                    card.classList.add('card-reveal');
                }
            });
        });
    });

    // 5. Accessible FAQ accordion
    const faqItems = document.querySelectorAll('.faq-item');
    faqItems.forEach((item) => {
        const trigger = item.querySelector('.faq-trigger');
        if (!trigger) return;

        trigger.addEventListener('click', () => {
            const isOpen = item.getAttribute('data-open') === 'true';

            faqItems.forEach((other) => {
                other.setAttribute('data-open', 'false');
                const otherTrigger = other.querySelector('.faq-trigger');
                if (otherTrigger) otherTrigger.setAttribute('aria-expanded', 'false');
            });

            if (!isOpen) {
                item.setAttribute('data-open', 'true');
                trigger.setAttribute('aria-expanded', 'true');
            }
        });
    });

    // Shared field validation helpers
    const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    function toggleFieldError(input, errorEl, message) {
        if (!input || !errorEl) return;
        if (message) {
            errorEl.textContent = message;
            errorEl.classList.remove('hidden');
            input.classList.add('border-rose-500');
            input.setAttribute('aria-invalid', 'true');
        } else {
            errorEl.textContent = '';
            errorEl.classList.add('hidden');
            input.classList.remove('border-rose-500');
            input.removeAttribute('aria-invalid');
        }
    }

    function setAlertBanner(alertEl, message) {
        if (!alertEl) return;
        if (message) {
            alertEl.textContent = message;
            alertEl.classList.remove('hidden');
        } else {
            alertEl.textContent = '';
            alertEl.classList.add('hidden');
        }
    }

    // 6. Enquiry form validation & MongoDB backend submission
    const form = document.getElementById('enquiry-form');
    const enquiryTypeSelect = document.getElementById('enquiry-type');
    const submitBtn = document.getElementById('submit-enquiry-btn');
    const submitLabel = document.getElementById('submit-enquiry-label');
    const formAlert = document.getElementById('enquiry-form-error');
    const successBox = document.getElementById('enquiry-success');
    const successRefBadge = document.getElementById('enquiry-ref-badge');
    const successText = document.getElementById('enquiry-success-text');
    const resetBtn = document.getElementById('reset-enquiry-btn');

    let isSubmitting = false;

    const setFieldError = (fieldId, message) => {
        const input = document.getElementById(fieldId);
        const errorEl = document.querySelector(`[data-error-for="${fieldId}"]`);
        toggleFieldError(input, errorEl, message);
    };

    const formFields = ['full-name', 'email', 'phone', 'current-stage', 'enquiry-type', 'goals'];

    const resetEnquiryForm = () => {
        if (!form || !successBox) return;
        form.reset();
        formFields.forEach((id) => setFieldError(id, ''));
        setAlertBanner(formAlert, '');
        if (successRefBadge) {
            successRefBadge.classList.add('hidden');
            successRefBadge.classList.remove('inline-block');
        }
        form.classList.remove('hidden');
        successBox.classList.add('hidden');
    };

    // Sync CTA intent with enquiry form select (also re-opens form if success state was visible)
    const intentLinks = document.querySelectorAll('[data-enquiry-intent]');
    intentLinks.forEach((link) => {
        link.addEventListener('click', () => {
            const intent = link.getAttribute('data-enquiry-intent');
            if (successBox && !successBox.classList.contains('hidden')) {
                resetEnquiryForm();
            }
            if (enquiryTypeSelect && intent) {
                enquiryTypeSelect.value = intent;
            }
        });
    });

    if (form && successBox && successText) {
        formFields.forEach((id) => {
            const field = document.getElementById(id);
            if (field) {
                const clear = () => {
                    setFieldError(id, '');
                    setAlertBanner(formAlert, '');
                };
                field.addEventListener('input', clear);
                field.addEventListener('change', clear);
            }
        });

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            if (isSubmitting) return;
            setAlertBanner(formAlert, '');

            const fullName = document.getElementById('full-name').value.trim();
            const email = document.getElementById('email').value.trim();
            const phone = document.getElementById('phone').value.trim();
            const currentStage = document.getElementById('current-stage').value;
            const enquiryType = enquiryTypeSelect ? enquiryTypeSelect.value : 'guidance';
            const goals = document.getElementById('goals').value.trim();

            let hasError = false;

            if (fullName.length < 2 || fullName.length > 100) {
                setFieldError('full-name', 'Please enter your full name (2–100 characters).');
                hasError = true;
            }
            if (!EMAIL_REGEX.test(email) || email.length > 160) {
                setFieldError('email', 'Please enter a valid email address.');
                hasError = true;
            }
            const phoneDigits = phone.replace(/\D/g, '');
            if (phoneDigits.length < 8 || phoneDigits.length > 15 || phone.length > 25) {
                setFieldError('phone', 'Please enter a valid phone or WhatsApp number (8–15 digits).');
                hasError = true;
            }
            if (!currentStage) {
                setFieldError('current-stage', 'Please select your current stage.');
                hasError = true;
            }
            if (goals.length > 1000) {
                setFieldError('goals', 'Please keep your message under 1000 characters.');
                hasError = true;
            }

            if (hasError) {
                const firstInvalid = form.querySelector('[aria-invalid="true"]');
                if (firstInvalid) firstInvalid.focus();
                return;
            }

            isSubmitting = true;
            if (submitBtn) submitBtn.disabled = true;
            if (submitLabel) submitLabel.textContent = 'Submitting...';

            try {
                const response = await fetch(`${apiBase}/api/enquiries`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        fullName,
                        email,
                        phone,
                        currentStage,
                        enquiryType,
                        goals
                    })
                });

                const data = await response.json().catch(() => ({}));

                if (!response.ok || !data.ok) {
                    if (data.errors && typeof data.errors === 'object') {
                        const fieldAlias = {
                            fullName: 'full-name',
                            currentStage: 'current-stage',
                            enquiryType: 'enquiry-type'
                        };
                        Object.entries(data.errors).forEach(([fieldId, msg]) => {
                            setFieldError(fieldAlias[fieldId] || fieldId, msg);
                        });
                    }
                    setAlertBanner(
                        formAlert,
                        data.error || 'Unable to submit your enquiry right now. Please try again.'
                    );
                    return;
                }

                const intentLabels = {
                    guidance: 'free 15-minute guidance call request',
                    apply: 'cohort application',
                    brochure: 'syllabus brochure request'
                };

                if (successRefBadge && data.enquiry?.referenceId) {
                    successRefBadge.textContent = `Reference ID: ${data.enquiry.referenceId}`;
                    successRefBadge.classList.remove('hidden');
                    successRefBadge.classList.add('inline-block');
                }

                successText.textContent = `Thank you, ${fullName}! Your ${intentLabels[enquiryType] || 'enquiry'} has been saved to our system. Our team will reach out to you at ${email} within 24 business hours.`;
                form.classList.add('hidden');
                successBox.classList.remove('hidden');
            } catch {
                setAlertBanner(
                    formAlert,
                    'Could not connect to the server. Please check your connection and try again.'
                );
            } finally {
                isSubmitting = false;
                if (submitBtn) submitBtn.disabled = false;
                if (submitLabel) submitLabel.textContent = 'Submit Enquiry';
            }
        });
    }

    if (resetBtn) {
        resetBtn.addEventListener('click', resetEnquiryForm);
    }

    // 7. Public contact form with inline validation & server-side email delivery
    const contactForm = document.getElementById('contact-form');
    const contactSubmitBtn = document.getElementById('submit-contact-btn');
    const contactSubmitLabel = document.getElementById('submit-contact-label');
    const contactFormError = document.getElementById('contact-form-error');
    const contactFormSuccess = document.getElementById('contact-form-success');
    const resetContactBtn = document.getElementById('reset-contact-btn');

    const setContactFieldError = (fieldName, message) => {
        if (!contactForm) return;
        const input = contactForm.elements.namedItem(fieldName);
        const errorEl = document.querySelector(`[data-contact-error-for="${fieldName}"]`);
        toggleFieldError(input, errorEl, message);
    };

    if (contactForm && contactSubmitBtn && contactFormError && contactFormSuccess) {
        const contactFieldNames = ['fullName', 'email', 'phone', 'subject', 'message'];
        let isContactSubmitting = false;

        contactFieldNames.forEach((name) => {
            const field = contactForm.elements.namedItem(name);
            if (field) {
                field.addEventListener('input', () => {
                    setContactFieldError(name, '');
                    setAlertBanner(contactFormError, '');
                });
            }
        });

        contactForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            if (isContactSubmitting || contactSubmitBtn.disabled) return;
            setAlertBanner(contactFormError, '');

            const formData = new FormData(contactForm);
            const fullName = String(formData.get('fullName') || '').trim();
            const email = String(formData.get('email') || '').trim();
            const phone = String(formData.get('phone') || '').trim();
            const subject = String(formData.get('subject') || '').trim();
            const message = String(formData.get('message') || '').trim();
            const website = String(formData.get('website') || '');

            let hasError = false;

            if (fullName.length < 2 || fullName.length > 100) {
                setContactFieldError('fullName', 'Please enter your full name (2–100 characters).');
                hasError = true;
            }
            if (!EMAIL_REGEX.test(email) || email.length > 254) {
                setContactFieldError('email', 'Please enter a valid email address.');
                hasError = true;
            }
            const phoneDigits = phone.replace(/\D/g, '');
            if (phoneDigits.length < 8 || phoneDigits.length > 15 || phone.length > 25) {
                setContactFieldError('phone', 'Please enter a valid mobile number (8–15 digits).');
                hasError = true;
            }
            if (subject.length < 3 || subject.length > 150) {
                setContactFieldError('subject', 'Please enter a subject (3–150 characters).');
                hasError = true;
            }
            if (message.length < 10 || message.length > 5000) {
                setContactFieldError('message', 'Please enter a message (10–5,000 characters).');
                hasError = true;
            }

            if (hasError) {
                const firstInvalid = contactForm.querySelector('[aria-invalid="true"]');
                if (firstInvalid) firstInvalid.focus();
                return;
            }

            isContactSubmitting = true;
            contactSubmitBtn.disabled = true;
            if (contactSubmitLabel) contactSubmitLabel.textContent = 'Sending...';

            try {
                const response = await fetch(`${apiBase}/api/contact`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ fullName, email, phone, subject, message, website })
                });
                const data = await response.json().catch(() => ({}));

                if (!response.ok || !data.ok) {
                    if (data.errors && typeof data.errors === 'object') {
                        Object.entries(data.errors).forEach(([name, errMsg]) => {
                            if (contactFieldNames.includes(name) && typeof errMsg === 'string') {
                                setContactFieldError(name, errMsg);
                            }
                        });
                    }
                    setAlertBanner(
                        contactFormError,
                        data.error || 'We could not deliver your message. Please try again or contact us by email or phone.'
                    );
                    return;
                }

                contactForm.classList.add('hidden');
                contactFormSuccess.classList.remove('hidden');
            } catch {
                setAlertBanner(
                    contactFormError,
                    'We could not connect to Career Compass. Please try again or contact us by email or phone.'
                );
            } finally {
                isContactSubmitting = false;
                contactSubmitBtn.disabled = false;
                if (contactSubmitLabel) contactSubmitLabel.textContent = 'Send Message';
            }
        });

        if (resetContactBtn) {
            resetContactBtn.addEventListener('click', () => {
                contactForm.reset();
                contactFieldNames.forEach((name) => setContactFieldError(name, ''));
                setAlertBanner(contactFormError, '');
                contactFormSuccess.classList.add('hidden');
                contactForm.classList.remove('hidden');
            });
        }
    }
});
