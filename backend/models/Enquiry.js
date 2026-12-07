const mongoose = require('mongoose');
const crypto = require('node:crypto');

const STAGES = ['final-year', 'fresh-grad', 'early-career', 'career-switch'];
const INTENTS = ['guidance', 'apply', 'brochure'];
const STATUSES = ['pending', 'contacted', 'enrolled'];

const enquirySchema = new mongoose.Schema(
    {
        referenceId: {
            type: String,
            unique: true,
            default: () => `CCA-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
        },
        fullName: {
            type: String,
            required: [true, 'Full name is required.'],
            trim: true,
            minlength: [2, 'Full name must be at least 2 characters.'],
            maxlength: [100, 'Full name cannot exceed 100 characters.']
        },
        email: {
            type: String,
            required: [true, 'Email address is required.'],
            trim: true,
            lowercase: true,
            maxlength: [160, 'Email cannot exceed 160 characters.'],
            match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please enter a valid email address.']
        },
        phone: {
            type: String,
            required: [true, 'Phone / WhatsApp number is required.'],
            trim: true,
            maxlength: [25, 'Phone number cannot exceed 25 characters.'],
            validate: {
                validator(value) {
                    const digits = String(value || '').replace(/\D/g, '');
                    return digits.length >= 8 && digits.length <= 15;
                },
                message: 'Please enter a valid phone or WhatsApp number (8–15 digits).'
            }
        },
        currentStage: {
            type: String,
            required: [true, 'Current stage is required.'],
            enum: {
                values: STAGES,
                message: 'Please select a valid current stage.'
            }
        },
        enquiryType: {
            type: String,
            enum: {
                values: INTENTS,
                message: 'Please select a valid enquiry type.'
            },
            default: 'guidance'
        },
        goals: {
            type: String,
            trim: true,
            maxlength: [1000, 'Notes cannot exceed 1000 characters.'],
            default: ''
        },
        status: {
            type: String,
            enum: {
                values: STATUSES,
                message: 'Status must be pending, contacted, or enrolled.'
            },
            default: 'pending'
        },
        adminNotes: {
            type: String,
            trim: true,
            maxlength: [1000, 'Admin notes cannot exceed 1000 characters.'],
            default: ''
        },
        submittedAt: {
            type: Date,
            default: Date.now
        }
    },
    {
        timestamps: true
    }
);

enquirySchema.index({ status: 1, submittedAt: -1 });
enquirySchema.index({ email: 1, submittedAt: -1 });

module.exports = mongoose.model('Enquiry', enquirySchema);
module.exports.STAGES = STAGES;
module.exports.INTENTS = INTENTS;
module.exports.STATUSES = STATUSES;
