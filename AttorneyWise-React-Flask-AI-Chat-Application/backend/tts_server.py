from flask import Flask, jsonify, request
from flask_cors import CORS
from gtts import gTTS
from io import BytesIO

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})


# Load Flan-T5 
AI_AVAILABLE = False
tokenizer = None
model = None

try:
    from transformers import T5Tokenizer, T5ForConditionalGeneration
    import torch
    print("Loading Flan-T5 model (first run downloads ~250 MB)...")
    _model_name = "google/flan-t5-base"
    tokenizer = T5Tokenizer.from_pretrained(_model_name)
    model = T5ForConditionalGeneration.from_pretrained(_model_name)
    model.eval()
    AI_AVAILABLE = True
    print("Flan-T5 loaded.")
except Exception as e:
    print(f"[WARNING] Flan-T5 unavailable: {e}")
    print("Run:  pip install torch transformers")


def _generate(prompt: str, max_new_tokens: int = 200) -> str:
    """
    Flan-T5 encoder-decoder inference.
    Works best with reading-comprehension / instruction prompts, NOT role-play.
    """
    inputs = tokenizer(
        prompt, return_tensors="pt", max_length=512, truncation=True, padding=True
    )
    with torch.no_grad():
        outputs = model.generate(
            inputs["input_ids"],
            attention_mask=inputs["attention_mask"],
            max_new_tokens=max_new_tokens,
            num_beams=4,
            early_stopping=True,
            no_repeat_ngram_size=3,
            repetition_penalty=1.5,
            length_penalty=1.0,
        )
    result = tokenizer.decode(outputs[0], skip_special_tokens=True).strip()
    return result


# ── Load LSTM legal document classifier (trained model) ───────────────────────
CLASSIFIER_AVAILABLE = False
classifier_model = None
LEGAL_CATEGORIES = [
    "Traffic Violation - Minor",
    "Traffic Violation - Major",
    "License Offense",
    "Vehicle Offense",
    "Speeding Offense",
    "DUI/DWI Offense",
    "Reckless Driving",
    "Hit and Run",
    "Insurance Offense",
    "Other Traffic Offense",
]

try:
    import os
    import json
    import numpy as np
    from tensorflow.keras.models import load_model as tf_load_model
    from tensorflow.keras.preprocessing.text import Tokenizer as KerasTokenizer
    from tensorflow.keras.preprocessing.sequence import pad_sequences as keras_pad

    _h5_path = os.path.join(
        os.path.dirname(__file__), '..', 'Model', 'Trainer', 'legal_document_classifier.h5'
    )
    _vocab_path = os.path.join(
        os.path.dirname(__file__), '..', 'Model', 'tokenizer_vocab.json'
    )

    if os.path.exists(_h5_path):
        classifier_model = tf_load_model(_h5_path)
        # Load the saved training vocabulary so the tokenizer matches what the model was trained on
        if os.path.exists(_vocab_path):
            with open(_vocab_path, 'r') as _f:
                _word_index = json.load(_f)
            _classifier_tokenizer = KerasTokenizer(num_words=1000)
            _classifier_tokenizer.word_index = _word_index
            _classifier_tokenizer.index_word = {v: k for k, v in _word_index.items()}
            print("LSTM legal document classifier loaded with saved tokenizer vocab.")
        else:
            _classifier_tokenizer = None
            print("LSTM model loaded (no saved tokenizer — keyword fallback active).")
        CLASSIFIER_AVAILABLE = True
    else:
        print(f"[WARNING] LSTM model not found at {_h5_path}.")
except Exception as e:
    print(f"[WARNING] TensorFlow unavailable ({e}). Keyword classifier will be used.")


def _keyword_classify(text: str):
    t = text.lower()
    if any(k in t for k in ['drunk', 'alcohol', 'dui', 'dwi', 'intoxicat']):
        return "DUI/DWI Offense", 82
    if any(k in t for k in ['speed', 'speeding', 'overspeed', 'mph', 'km/h']):
        return "Speeding Offense", 80
    if any(k in t for k in ['license', 'licence', 'suspend', 'revoke', 'permit']):
        return "License Offense", 78
    if any(k in t for k in ['hit and run', 'fled', 'left the scene']):
        return "Hit and Run", 85
    if any(k in t for k in ['reckless', 'dangerous driving', 'aggressive']):
        return "Reckless Driving", 75
    if any(k in t for k in ['insurance', 'uninsured', 'no coverage']):
        return "Insurance Offense", 77
    if any(k in t for k in ['vehicle', 'registration', 'roadworthy']):
        return "Vehicle Offense", 72
    if any(k in t for k in ['minor', 'parking', 'signal', 'stop sign', 'seatbelt']):
        return "Traffic Violation - Minor", 70
    if any(k in t for k in ['major', 'serious', 'fatal', 'injury', 'accident']):
        return "Traffic Violation - Major", 74
    return "Other Traffic Offense", 60


def _classify_document(text: str):
    """LSTM model first (using saved training vocab); keyword heuristic fallback."""
    if CLASSIFIER_AVAILABLE and _classifier_tokenizer is not None:
        try:
            seq = _classifier_tokenizer.texts_to_sequences([text])
            padded = keras_pad(seq, maxlen=1000)
            probs = classifier_model.predict(padded, verbose=0)[0]
            idx = int(np.argmax(probs))
            conf = float(probs[idx])
            label = LEGAL_CATEGORIES[idx] if idx < len(LEGAL_CATEGORIES) else f"Category {idx}"
            if conf < 0.25:
                return _keyword_classify(text)
            return label, round(conf * 100, 1)
        except Exception as e:
            print(f"[WARNING] LSTM inference failed: {e}")
    return _keyword_classify(text)


# RAG knowledge base one detailed passage per topic
# Flan-T5 reads the relevant passage + the user's question and generates an
# answer. Each passage is a dense paragraph so the model has enough to work with.
LEGAL_KNOWLEDGE = {
    # ------------------------------------------------------------------ #
    #  FINES & PENALTIES                                                   #
    # ------------------------------------------------------------------ #
    "fine": (
        "Traffic fine amounts in Sri Lanka are set under the Motor Traffic Act and its amendments. "
        "Driving without a valid license: fine up to LKR 25,000 and possible vehicle impoundment. "
        "Driving without insurance: LKR 5,000 to LKR 15,000. "
        "Not wearing a seatbelt: LKR 1,000 to LKR 3,000. "
        "Using a mobile phone while driving: LKR 2,500 to LKR 5,000. "
        "Minor parking violations: LKR 2,500 to LKR 10,000. "
        "Speeding (minor excess): LKR 5,000; serious speeding: up to LKR 25,000. "
        "Running a red light or traffic signal: LKR 2,500 to LKR 10,000. "
        "Reckless or dangerous driving: LKR 10,000 to LKR 50,000. "
        "DUI (drunk driving): LKR 25,000 to LKR 100,000 plus mandatory license suspension. "
        "Unsafe overtaking: LKR 5,000 to LKR 15,000. "
        "Overloading a commercial vehicle: LKR 10,000 to LKR 50,000. "
        "Driving an unregistered vehicle: LKR 5,000 to LKR 25,000. "
        "Failure to yield to a pedestrian at a crossing: LKR 2,500 to LKR 5,000. "
        "Helmet offense (motorcycle): LKR 1,000 to LKR 2,500. "
        "A traffic attorney may negotiate a reduced fine with the prosecutor, especially "
        "for first-time offenders with no prior record. For financial hardship, the defendant may apply "
        "to the court for a structured payment instalment plan. Ignoring a fine or summons can result "
        "in license suspension or a bench warrant, so it is important to respond promptly."
    ),
    # ------------------------------------------------------------------ #
    #  APPEAL & CONTESTING A FINE                                          #
    # ------------------------------------------------------------------ #
    "appeal": (
        "Under Sri Lankan traffic law, a person who receives a traffic fine has the right to appeal "
        "the decision at the Magistrate's Court within 14 days of the fine notice. Paying the fine "
        "before appealing is treated as an admission of guilt and waives the right to contest. "
        "To appeal, the citizen must file a written appeal letter stating clear grounds for contesting "
        "the fine, such as procedural errors by the officer, incorrect details on the notice, lack of "
        "proper signage, faulty equipment, or emergency circumstances. Supporting evidence such as "
        "dashcam footage, witness statements, GPS logs, and photographs of road conditions should be "
        "submitted with the appeal. A qualified traffic law attorney can review the fine notice for "
        "procedural defects and significantly strengthen the appeal. The court will set a hearing date "
        "and both parties may present evidence before the Magistrate issues a ruling. "
        "If dissatisfied with the Magistrate's decision, a further appeal may be filed at the High Court "
        "within 14 days of the judgment. Grounds for dismissal include: officer not certified to use the "
        "equipment, fine notice missing mandatory fields, incorrect vehicle registration on the notice, "
        "or the offense location having no valid signage at the time."
    ),
    # ------------------------------------------------------------------ #
    #  SPEEDING                                                            #
    # ------------------------------------------------------------------ #
    "speeding": (
        "Speeding offenses in Sri Lanka are prosecuted under the Motor Traffic Act. Speed limits are: "
        "50 km/h in urban areas, 70 km/h on rural roads, and 100 km/h on expressways unless otherwise "
        "posted. The prosecution must prove beyond reasonable doubt that the defendant exceeded the "
        "speed limit at the specific location and time stated in the fine. Legal defenses include: "
        "challenging the calibration and certification records of the speed detection device (radar gun "
        "or fixed camera), as equipment must be regularly certified by an accredited body; "
        "presenting GPS or dashcam data showing the vehicle's actual speed; demonstrating that speed "
        "limit signs were missing, obscured, or incorrectly placed at the location; proving an "
        "emergency situation such as a medical crisis justified the speed; or showing that the officer "
        "identified the wrong vehicle. Under the Right to Information Act, the defendant can formally "
        "request calibration records and officer training certificates. Even a minor procedural error, "
        "such as the officer failing to properly identify the vehicle or record the correct time, can "
        "result in dismissal of the charge. Fines range from LKR 5,000 to LKR 25,000."
    ),
    # ------------------------------------------------------------------ #
    #  CITIZEN RIGHTS DURING A POLICE STOP                                 #
    # ------------------------------------------------------------------ #
    "rights": (
        "When stopped by a police officer or issued a traffic fine in Sri Lanka, a citizen has the "
        "following legal rights under the Constitution and Motor Traffic Act: the right to request the "
        "officer's full name, badge number, and police station in writing; the right to remain silent "
        "and not self-incriminate beyond providing identification and vehicle documents; the right to "
        "refuse to sign any document they do not understand; the right to request a court hearing "
        "instead of paying the fine on the spot; the right to legal representation in all court "
        "proceedings; the right to appeal any fine within 14 days; the right to request a receipt for "
        "any payment; and the right to request a copy of any statement made. Officers must explain the "
        "reason for the stop clearly and professionally. Citizens must be treated with dignity and "
        "respect. If an officer demands a bribe or behaves improperly, the citizen can report the "
        "officer to the Senior Superintendent of Police (SSP) or the Police Commission. At a "
        "checkpoint, the officer may ask for the driving license, CR Book, and insurance certificate "
        "but cannot search the vehicle without reasonable suspicion or a court order."
    ),
    # ------------------------------------------------------------------ #
    #  DOCUMENTS & EVIDENCE FOR COURT                                      #
    # ------------------------------------------------------------------ #
    "documents": (
        "For a Sri Lankan Magistrate's Court hearing on a traffic matter, the following documents and "
        "evidence are important: the original fine notice showing the officer's name, badge number, "
        "date, time, and exact location of the alleged offense; dashcam or mobile phone footage of the "
        "incident and road conditions; written witness statements with full names and contact details; "
        "photographs of road signs, road markings, and conditions at the relevant location; vehicle "
        "maintenance records if a mechanical defect was involved; GPS or phone location data "
        "timestamped at the relevant time; driving license and vehicle registration certificate (CR Book); "
        "insurance certificate; and any correspondence with the police or traffic authority. "
        "Digital evidence such as dashcam footage must be preserved immediately as it can be "
        "automatically overwritten. Under the Right to Information Act (RTI), the defendant can "
        "formally request the officer's certification, equipment calibration records, and the original "
        "police report. Documents should be organised in chronological order and three copies made: "
        "one for the court, one for the attorney, and one for personal records."
    ),
    # ------------------------------------------------------------------ #
    #  COURT PROCEDURE                                                     #
    # ------------------------------------------------------------------ #
    "court": (
        "Sri Lankan traffic cases are heard in the Magistrate's Court. The defendant must attend on "
        "the scheduled date with all documents and evidence. They enter a plea of guilty or not guilty. "
        "If not guilty, a hearing date is set on which both the prosecution and the defendant present "
        "their evidence. Witnesses may be called and cross-examined. The Magistrate delivers a verdict "
        "and, if guilty, a sentence or fine. Defendants must dress formally, arrive at least 30 minutes "
        "early, address the Magistrate as 'Your Honour', and speak respectfully at all times. "
        "Failure to attend court without prior notification can result in a bench warrant being issued. "
        "A traffic law attorney can file preliminary motions to exclude improperly obtained evidence, "
        "negotiate with the prosecutor for a reduced charge, and cross-examine the officer. "
        "If unsatisfied with the Magistrate's verdict, a further appeal may be filed at the High Court "
        "within 14 days of the judgment. Cases involving serious injury or death may be referred to "
        "the High Court directly. Defendants should never discuss case details with the opposing party "
        "or police outside of court without their attorney present."
    ),
    # ------------------------------------------------------------------ #
    #  LAWYER / LEGAL REPRESENTATION                                       #
    # ------------------------------------------------------------------ #
    "lawyer": (
        "A traffic law attorney in Sri Lanka assists clients by reviewing fine documentation for "
        "procedural errors, filing formal appeals, preparing evidence bundles, cross-examining police "
        "witnesses, negotiating with prosecutors for reduced charges, and representing clients in "
        "Magistrate's Court. Attorneys are registered with the Bar Association of Sri Lanka (BASL). "
        "It is strongly advisable to hire a lawyer when the fine amount is significant (above LKR 10,000), "
        "when the driving license is at risk of suspension or revocation, when criminal charges are "
        "involved such as DUI, reckless driving, or a hit-and-run, when there have been previous "
        "traffic violations that could lead to harsher penalties, or when the citizen believes the "
        "fine was unjustly or incorrectly issued. The cost of legal representation is often less than "
        "the fine amount itself. A lawyer can also arrange bail, apply for restricted licenses during "
        "suspension, and apply to recall bench warrants. Citizens may contact the BASL Legal Aid "
        "Commission for low-cost or free legal assistance if they cannot afford private representation."
    ),
    # ------------------------------------------------------------------ #
    #  DRIVING LICENSE                                                     #
    # ------------------------------------------------------------------ #
    "license": (
        "Driving licenses in Sri Lanka are issued by the Department of Motor Traffic (DMT). "
        "The minimum age for a light vehicle or motorcycle license is 18 years. "
        "A license may be suspended by court order or by the DMT for accumulating serious traffic "
        "offenses. A citizen whose license is suspended may apply for a formal review at the DMT or "
        "file an appeal at the Magistrate's Court within 14 days of the suspension notice. "
        "In some cases, an attorney can obtain a restricted license that allows driving for essential "
        "work purposes during the suspension period. After the suspension period, the holder must "
        "apply to the DMT for formal reinstatement, which may require passing a driving test or "
        "completing a driver rehabilitation program. Driving with a suspended or revoked license is "
        "a serious criminal offense and can result in imprisonment. "
        "Driving without ever having obtained a license attracts fines up to LKR 25,000 and possible "
        "vehicle impoundment. It is essential to resolve suspension matters through legal channels "
        "before resuming driving."
    ),
    # ------------------------------------------------------------------ #
    #  DUI / DRUNK DRIVING                                                 #
    # ------------------------------------------------------------------ #
    "dui": (
        "Driving under the influence (DUI) of alcohol or drugs in Sri Lanka is prosecuted under the "
        "Motor Traffic Act. The legal blood alcohol limit is 80 milligrams per 100 millilitres of blood. "
        "Police may conduct roadside breathalyser tests at any checkpoint. A positive result may be "
        "followed by a blood test at a hospital as confirmatory evidence. "
        "Penalties for a first DUI offense: fine of LKR 25,000 to LKR 100,000 and mandatory license "
        "suspension for 6 months to 1 year. For repeat offenders: higher fines, license revocation, "
        "and possible imprisonment. If the DUI caused an accident with injury or death, criminal "
        "charges under the Penal Code apply, including culpable homicide, carrying up to 10 years "
        "imprisonment. Legal defenses include: challenging the calibration and maintenance records of "
        "the breathalyser device; questioning the procedure followed during the test; challenging the "
        "chain of custody of blood samples; or demonstrating the reading was affected by a medical "
        "condition or prescription medication. DUI is a serious criminal matter and an experienced "
        "traffic attorney should be consulted immediately upon arrest."
    ),
    # ------------------------------------------------------------------ #
    #  INSURANCE                                                           #
    # ------------------------------------------------------------------ #
    "insurance": (
        "Under Sri Lankan law, all motor vehicles must carry at least third-party insurance to legally "
        "operate on public roads. Driving without valid insurance is an offense under the Motor Traffic "
        "Act, attracting fines of LKR 5,000 to LKR 15,000. Third-party insurance covers damage or "
        "injury caused to other parties in an accident. Comprehensive insurance additionally covers "
        "the insured vehicle itself. Insurance must be renewed before expiry; driving with an expired "
        "policy is treated the same as driving without insurance. "
        "If insurance lapsed unintentionally, providing proof of immediate policy reinstatement to "
        "the court may result in a reduced penalty, especially for first-time offenders. "
        "Citizens must carry the insurance certificate in the vehicle at all times as it may be "
        "requested at any checkpoint. If an accident occurs involving an uninsured vehicle, the "
        "Motor Traffic (Third Party Insurance) Act requires the Motor Insurance Bureau of Sri Lanka "
        "(MIBSL) to compensate injured third parties up to a set limit. An attorney can advise on "
        "insurance liability and compensation claims after an accident."
    ),
    # ------------------------------------------------------------------ #
    #  SELF-PROTECTION STEPS                                               #
    # ------------------------------------------------------------------ #
    "protect": (
        "To protect yourself when facing a traffic fine in Sri Lanka, take these steps immediately: "
        "Do not pay the fine if you believe it was unjust — payment is treated as an admission of "
        "guilt and waives the right to appeal. At the scene, note the officer's badge number, "
        "the exact time, date, and location, weather and road conditions, and any witnesses present. "
        "Preserve all digital evidence immediately, especially dashcam footage which can be "
        "automatically overwritten. Photograph the road, signage, and surroundings. "
        "Request the officer's details formally in writing. "
        "Do not sign any statement without reading and understanding it fully. "
        "File an appeal at the Magistrate's Court within 14 days of the fine notice. "
        "Consult a qualified traffic attorney who can identify procedural errors and build a defense. "
        "Gather supporting evidence: GPS data, dashcam footage, witness statements, and photographs. "
        "Do not miss court dates or ignore summonses, as failure to appear results in a bench warrant. "
        "Keep copies of all documents — the fine notice, correspondence, and evidence — in a safe place."
    ),
    # ------------------------------------------------------------------ #
    #  GENERAL OVERVIEW                                                    #
    # ------------------------------------------------------------------ #
    "general": (
        "Sri Lankan traffic law is governed by the Motor Traffic Act No. 14 of 1951 and its amendments. "
        "All drivers must carry a valid driving license, vehicle registration certificate (CR Book), "
        "and insurance certificate when operating a vehicle on public roads. "
        "Common traffic offenses include: speeding, running red lights, using a mobile phone while "
        "driving, failure to wear a seatbelt, DUI, reckless driving, driving without a valid license "
        "or insurance, unsafe overtaking, illegal parking, and failure to yield to pedestrians. "
        "Citizens who receive traffic fines have the right to contest them at the Magistrate's Court "
        "within 14 days of the fine notice. All fine notices must clearly state the offense, the "
        "officer's details, and the date, time, and location. Any procedural error or missing "
        "information in the notice can be grounds for appeal. Serious offenses such as DUI, hit and "
        "run, and reckless driving causing injury carry criminal penalties including imprisonment. "
        "For serious offenses, legal representation by a BASL-registered attorney is strongly "
        "recommended. The DMT handles all license and vehicle registration matters."
    ),
    # ------------------------------------------------------------------ #
    #  TRAFFIC ACCIDENTS                                                   #
    # ------------------------------------------------------------------ #
    "accident": (
        "Under Sri Lankan law, any driver involved in a traffic accident that causes injury, death, "
        "or significant property damage must stop immediately at the scene and render reasonable "
        "assistance to any injured person. Failure to stop is a criminal offense. The accident must "
        "be reported to the nearest police station within 24 hours, after which the police will "
        "compile a B Report (accident report). At the scene: collect the other driver's name, NIC "
        "number, vehicle registration, and insurance details. Photograph vehicle positions, damage, "
        "skid marks, road conditions, and any traffic signs. Collect witness names and contact details. "
        "Do not admit fault or sign any statement at the scene without legal advice, as admissions "
        "can be used against you in court. Notify your insurance company within 48 hours of the "
        "accident. If injuries are involved, police will investigate and may file criminal charges. "
        "A traffic attorney can advise on liability, represent you at the accident inquiry, negotiate "
        "insurance settlements, and defend against criminal charges arising from the accident. "
        "Failing to report an accident to police is itself a separate offense attracting fines."
    ),
    # ------------------------------------------------------------------ #
    #  HIT AND RUN                                                         #
    # ------------------------------------------------------------------ #
    "hit_and_run": (
        "Leaving the scene of a traffic accident (hit and run) is a serious criminal offense under "
        "the Motor Traffic Act and the Penal Code of Sri Lanka. If a driver causes an accident "
        "resulting in injury or death and leaves without stopping, they face criminal charges "
        "including failing to stop, failing to render aid, failing to report, and potentially "
        "culpable homicide, carrying prison sentences of up to 10 years. "
        "If you are the victim of a hit and run, report it immediately to the police with as much "
        "information as possible: the vehicle's number plate (full or partial), make, model, colour, "
        "and direction of travel. Surveillance footage from nearby businesses, traffic cameras, or "
        "dashcams may be used to identify the vehicle. "
        "If you are accused of a hit and run, immediately consult a traffic attorney — do not make "
        "any statements to police without legal representation. An attorney can challenge whether "
        "the accused was aware an accident had occurred (for minor collisions), examine CCTV footage, "
        "and negotiate with the prosecution on charges and penalties. Turning yourself in voluntarily "
        "with legal representation is treated more favourably by the court than being arrested."
    ),
    # ------------------------------------------------------------------ #
    #  PARKING VIOLATIONS                                                  #
    # ------------------------------------------------------------------ #
    "parking": (
        "Parking offenses in Sri Lanka are governed by the Motor Traffic Act and municipal by-laws. "
        "Illegal parking includes: parking on double yellow lines, blocking entrances or fire hydrants, "
        "parking in no-parking zones or bus stops, parking on pedestrian crossings, and parking facing "
        "oncoming traffic. Fines range from LKR 2,500 to LKR 10,000 depending on the zone and severity. "
        "In urban areas such as Colombo, the Colombo Municipal Council (CMC) has additional parking "
        "enforcement powers. Vehicles parked illegally may be wheel-clamped or towed to an impound "
        "yard. To recover a clamped or towed vehicle, the owner must pay the fine plus impound and "
        "storage fees at the relevant authority, and present the CR Book and driving license. "
        "If the fine notice contains errors — such as the wrong vehicle registration number, incorrect "
        "date, or wrong location — it can be challenged at the Magistrate's Court. "
        "Parking meters in Colombo require payment during designated hours (typically 7am–7pm). "
        "Keep parking receipts and photographs as evidence when disputing a parking fine."
    ),
    # ------------------------------------------------------------------ #
    #  SEATBELT LAW                                                        #
    # ------------------------------------------------------------------ #
    "seatbelt": (
        "Under the Motor Traffic Act of Sri Lanka, wearing a seatbelt is mandatory for the driver "
        "and all front-seat passengers while the vehicle is in motion on a public road. "
        "The fine for not wearing a seatbelt is LKR 1,000 to LKR 3,000 per person. "
        "Children under 12 years of age must travel in the rear seats. Child safety seats are "
        "strongly recommended for children under 5 years of age. "
        "Officers at checkpoints may stop vehicles and issue on-the-spot fines for seatbelt violations. "
        "A medical exemption certificate from a registered medical practitioner is a valid defense "
        "against a seatbelt fine — for example, for post-surgical patients where a seatbelt causes "
        "physical harm. The certificate must be carried in the vehicle. "
        "To contest a seatbelt fine, the defendant can present a valid medical exemption or "
        "demonstrate that the officer's identification of the occupant was incorrect. "
        "Repeat seatbelt offenses can result in escalating fines and license demerit points."
    ),
    # ------------------------------------------------------------------ #
    #  HELMET / PROTECTIVE HEADGEAR (MOTORCYCLE)                          #
    # ------------------------------------------------------------------ #
    "helmet": (
        "Under the Motor Traffic Act of Sri Lanka and its Regulations, wearing an approved safety "
        "helmet is mandatory for both the motorcycle rider and any pillion passenger (rear rider) "
        "whenever the motorcycle is in motion on a public road. "
        "The helmet must comply with approved safety standards (BS or equivalent) and must be properly "
        "fastened with the chin-strap secured. Open-face helmets, non-standard caps, and unfastened "
        "helmets are all treated as non-compliant. "
        "The fine for riding a motorcycle without a helmet is LKR 1,000 to LKR 2,500. Both the rider "
        "and the pillion passenger can be fined separately if neither is wearing a helmet. "
        "Traffic police can stop a motorcycle at any checkpoint or on patrol and issue an on-the-spot "
        "fine for a helmet violation. The fine notice must state the vehicle registration number, "
        "time, location, and the officer's details. "
        "Defenses against a helmet fine: (1) The helmet was worn but improperly recorded by the "
        "officer — dashcam or CCTV footage can disprove the officer's observation. (2) Mistaken "
        "identity of the rider. (3) The stop was at a private road or property, not a public road. "
        "To contest a helmet fine, file a written appeal at the Magistrate's Court within 14 days of "
        "the fine notice. Paying the fine before appealing is treated as an admission of guilt. "
        "Repeat helmet offenses attract escalating fines and can result in license demerit points. "
        "Riders under 18 are additionally subject to the underage driving provisions of the Act."
    ),
    # ------------------------------------------------------------------ #
    #  MOBILE PHONE WHILE DRIVING                                          #
    # ------------------------------------------------------------------ #
    "mobile": (
        "Using a handheld mobile phone or any electronic device while driving is prohibited under "
        "the Motor Traffic Act in Sri Lanka. The fine is LKR 2,500 to LKR 5,000 per offense. "
        "Prohibited activities include: making or receiving calls by holding the phone, sending "
        "text messages, using social media, or operating navigation apps while holding the device. "
        "Permitted alternatives include hands-free kits, Bluetooth earpieces, or a phone mounted "
        "in a dashboard holder that does not require the driver to hold or look away from the road. "
        "Police officers can issue fines at checkpoints or based on roadside observation. Dashcam "
        "footage, CCTV, or the officer's direct observation serves as evidence. "
        "To contest a mobile phone fine, the defendant must show the officer's observation was "
        "mistaken, or that they were using a fully hands-free device. Providing phone call logs "
        "showing the phone was not in use at the time can be strong evidence. "
        "Repeat mobile phone violations lead to higher fines and may affect the license record."
    ),
    # ------------------------------------------------------------------ #
    #  RECKLESS / DANGEROUS DRIVING                                        #
    # ------------------------------------------------------------------ #
    "reckless": (
        "Reckless or dangerous driving is a serious criminal offense under the Motor Traffic Act of "
        "Sri Lanka. It is defined as driving in a manner that endangers or is likely to endanger the "
        "safety of any other person or property on a public road. "
        "Examples include: aggressive overtaking, extreme speeding in populated areas, weaving between "
        "lanes, ignoring red lights repeatedly, driving the wrong way, road rage incidents, and racing. "
        "Fines for reckless driving range from LKR 10,000 to LKR 50,000. "
        "If the reckless driving caused injury, the driver may face additional criminal charges under "
        "the Penal Code: causing grievous harm (up to 7 years imprisonment) or culpable homicide if "
        "a death resulted (up to 10 years imprisonment). "
        "The prosecution must prove the driving was objectively dangerous — not just a momentary error "
        "of judgment. Legal defenses include: sudden mechanical failure beyond the driver's control, "
        "sudden medical emergency (blackout, seizure), or challenging the officer's characterisation "
        "of the driving using dashcam or CCTV footage. A traffic attorney should be engaged "
        "immediately for any reckless driving charge involving injury or death."
    ),
    # ------------------------------------------------------------------ #
    #  VEHICLE IMPOUNDMENT / TOWING                                        #
    # ------------------------------------------------------------------ #
    "impound": (
        "Vehicles in Sri Lanka may be towed and impounded by police or municipal authorities for: "
        "illegal parking in a restricted zone, driving without a valid license, having an unregistered "
        "vehicle, at the scene of a serious traffic offense, or when a vehicle is abandoned on a road. "
        "Upon impoundment, the owner is given a notice stating the reason, the impound yard location, "
        "and the applicable fees. To recover an impounded vehicle, the owner must present: "
        "the vehicle registration certificate (CR Book), a valid driving license, proof of insurance, "
        "and pay all outstanding fines plus impound and daily storage fees. "
        "If the vehicle is impounded as evidence in a criminal case (e.g., DUI accident), it may be "
        "held until the court proceedings conclude. Vehicles that remain unclaimed after 90 days "
        "may be auctioned by the authority. "
        "A traffic attorney can apply for a court order to have the vehicle released pending trial, "
        "particularly if the vehicle is essential for the owner's livelihood. "
        "If the impoundment was improper (e.g., vehicle was legally parked), the owner can file a "
        "complaint at the Magistrate's Court for wrongful impoundment and claim costs."
    ),
    # ------------------------------------------------------------------ #
    #  TRAFFIC SIGNALS & RED LIGHTS                                        #
    # ------------------------------------------------------------------ #
    "traffic_signals": (
        "Running a red light or disobeying traffic signals is an offense under the Motor Traffic Act "
        "of Sri Lanka. Fines range from LKR 2,500 to LKR 10,000. "
        "In Colombo and major cities, red light cameras (automated enforcement cameras) capture "
        "violations and a fine notice is sent to the registered owner's address. "
        "Defenses against a red light camera fine include: the camera was not properly calibrated or "
        "certified; the traffic signal was malfunctioning at the time; the driver had already legally "
        "entered the intersection on amber before the light turned red; the vehicle shown in the image "
        "is not clearly identifiable; or the registered owner was not the driver at the time. "
        "Stop-sign violations (failing to come to a complete stop) and failing to yield at give-way "
        "signs also attract fines. Failing to yield to pedestrians at pedestrian signals is a "
        "separate offense. Evidence such as dashcam footage showing the signal state and the "
        "vehicle's position at the relevant time is strong proof in a court appeal. "
        "The defendant can also request the camera's certification records under the Right to "
        "Information Act as part of the defense."
    ),
    # ------------------------------------------------------------------ #
    #  BAIL PROCEDURE                                                      #
    # ------------------------------------------------------------------ #
    "bail": (
        "For serious traffic offenses in Sri Lanka — including DUI, reckless driving causing injury, "
        "hit and run, or driving with a suspended license — a person may be arrested and produced "
        "before the Magistrate's Court, usually within 24 hours of arrest. "
        "Bail is the temporary release of the accused from custody pending the conclusion of the trial. "
        "For minor traffic offenses, police bail may be granted at the police station. "
        "For serious offenses, court bail must be applied for before the Magistrate. "
        "Common bail conditions include: surrendering the driving license, providing one or more "
        "sureties (guarantors who sign a bond), periodic reporting to the police station, and "
        "not interfering with witnesses. "
        "A traffic attorney can make a strong bail application by presenting the client's personal "
        "circumstances, stable employment or family ties, lack of prior criminal record, the nature "
        "of the offense, and undertaking to appear at all court dates. "
        "Failure to comply with bail conditions can result in immediate remand custody. "
        "All outstanding traffic fines and summonses must be addressed to avoid additional complications. "
        "The accused must attend every court date while on bail — missing a date causes the bail to "
        "be forfeited and a bench warrant to be issued."
    ),
    # ------------------------------------------------------------------ #
    #  UNDERAGE / MINOR DRIVING                                            #
    # ------------------------------------------------------------------ #
    "minor": (
        "In Sri Lanka, the minimum legal age to obtain a driving license is 18 years for light "
        "vehicles and motorcycles. Driving without a license (including underage driving) is an "
        "offense under the Motor Traffic Act. "
        "If a minor (under 18) is caught driving, both the minor and the registered vehicle owner "
        "(typically a parent or guardian) can face penalties. The minor may be fined LKR 5,000 to "
        "LKR 25,000 and the vehicle may be impounded. The vehicle owner faces separate charges for "
        "permitting an unlicensed person to drive, attracting similar fines. "
        "Cases involving minors are considered under the Children and Young Persons Ordinance in "
        "addition to the Motor Traffic Act; the court will take the minor's age and personal "
        "circumstances into account during sentencing. "
        "A minor convicted of a traffic offense may face restrictions on obtaining a future driving "
        "license. Legal representation is important to protect the minor's record and future "
        "license eligibility. Parents or guardians should never permit a minor to drive any "
        "vehicle on a public road, as the consequences are serious for all parties."
    ),
    # ------------------------------------------------------------------ #
    #  COMMERCIAL & HEAVY VEHICLES                                         #
    # ------------------------------------------------------------------ #
    "commercial": (
        "Commercial vehicles in Sri Lanka — including buses, lorries, goods vehicles, three-wheelers, "
        "and heavy machinery — are subject to stricter regulations under the Motor Traffic Act. "
        "Drivers must hold the correct class of driving license for the vehicle type (Class A for "
        "motorcycles, Class B for light vehicles, Class C/D/E for heavy vehicles). "
        "Commercial vehicles must pass annual roadworthiness inspections (tied to Revenue License "
        "renewal) and must carry goods or passengers only within the weight and passenger capacity "
        "limits specified in the vehicle registration. "
        "Overloading is a serious offense attracting fines of LKR 10,000 to LKR 50,000; the excess "
        "load must be offloaded at the scene before the vehicle may proceed. "
        "Bus and heavy lorry drivers are subject to driving hours regulations to prevent fatigue; "
        "driving beyond the permitted continuous hours is an offense. "
        "A commercial vehicle involved in an accident may carry higher civil liability; the "
        "registered owner (employer) may face vicarious liability for the driver's negligence. "
        "Cargo must be properly secured and covered to prevent spillage on roads, which is a "
        "separate offense. Three-wheel (tuk-tuk) operators must carry a valid hire permit in "
        "addition to their driving license."
    ),
    # ------------------------------------------------------------------ #
    #  BENCH WARRANTS                                                      #
    # ------------------------------------------------------------------ #
    "warrant": (
        "A bench warrant in Sri Lanka is issued by the Magistrate's Court when a defendant fails to "
        "appear for a scheduled court hearing in a traffic case. Once a bench warrant is issued, "
        "the defendant can be arrested by police at any time — at home, at work, or at a roadblock — "
        "and immediately produced before the court. "
        "If you know or suspect a bench warrant has been issued against you, do not wait to be "
        "arrested. Contact a traffic attorney immediately. The attorney can apply to the Magistrate "
        "to recall (cancel) the bench warrant by filing an explanation for the absence (genuine "
        "illness, bereavement, or other compelling reason) and providing a firm undertaking of "
        "future attendance. In many cases the warrant is recalled on the same day with a surety. "
        "Bench warrants also arise from unpaid traffic fines that were not contested. "
        "An attorney can negotiate payment of the outstanding fine plus any costs to have the warrant "
        "recalled. Failure to address a bench warrant leads to arrest, possible remand, and "
        "forfeiture of any previously paid bail. All traffic summonses must be responded to promptly."
    ),
    # ------------------------------------------------------------------ #
    #  OVERTAKING VIOLATIONS                                               #
    # ------------------------------------------------------------------ #
    "overtake": (
        "Overtaking regulations in Sri Lanka are set by the Motor Traffic Act and the Highway Code. "
        "Overtaking is strictly prohibited: on solid white centre lines, within 30 metres of a "
        "pedestrian crossing, at junctions and intersections, on the brow of a hill or a curve where "
        "visibility is restricted, within 30 metres of a railway level crossing, in school zones, "
        "and when a vehicle ahead has signalled to turn right. "
        "Unsafe overtaking fines range from LKR 5,000 to LKR 15,000. In cases where dangerous "
        "overtaking caused an accident or near-miss, reckless driving charges may also be added. "
        "To contest an overtaking fine, the defendant can: challenge whether a solid white centre "
        "line was present and clearly visible at the overtaking point; present dashcam footage "
        "showing the road markings and the manoeuvre was safe and legal; or demonstrate that the "
        "officer's observation point did not provide a clear view of the manoeuvre. "
        "Dashcam recordings of the road surface, any line markings, and the traffic conditions "
        "at the moment of overtaking are critical evidence in court."
    ),
    # ------------------------------------------------------------------ #
    #  PEDESTRIAN LAWS                                                     #
    # ------------------------------------------------------------------ #
    "pedestrian": (
        "Under the Motor Traffic Act and the Highway Code of Sri Lanka, drivers must give way to "
        "pedestrians at all designated zebra crossings and pedestrian traffic signals. "
        "Failing to stop for a pedestrian at a crossing is a fine offense of LKR 2,500 to LKR 5,000 "
        "and can lead to criminal charges if the pedestrian is injured. "
        "Pedestrians have right of way at marked crossings when the pedestrian signal is green, "
        "and at zebra crossings without signals at all times. Drivers turning at an intersection "
        "must yield to pedestrians legally crossing in the turning path. "
        "In school zones (7am–5pm on school days), reduced speed limits apply and drivers must "
        "exercise heightened caution. Traffic wardens and crossing guards have legal authority to "
        "direct traffic and must be obeyed. "
        "If a pedestrian is injured because a driver failed to yield, criminal charges for causing "
        "grievous harm may be filed in addition to the traffic fine. "
        "Dashcam footage showing the driver's speed, the signal state, and the crossing situation "
        "is the most valuable evidence in pedestrian accident cases. "
        "Pedestrians must also obey crossing signals; crossing against a red pedestrian signal "
        "can reduce the driver's legal liability in an accident."
    ),
    # ------------------------------------------------------------------ #
    #  VEHICLE REGISTRATION (Motor Traffic Act Sections 2, 3, 10, 17, 18B) #
    # ------------------------------------------------------------------ #
    "registration": (
        "Under the Motor Traffic Act No. 14 of 1951 (as amended up to Act No. 10 of 2019), "
        "no person shall possess or use a motor vehicle unless it is registered with the "
        "Department of Motor Traffic (DMT) and the owner is registered as such — Section 2(1). "
        "The Certificate of Registration (CR Book) is prima facie evidence of ownership under "
        "Section 17 and must be carried in the vehicle at all times. "
        "PENALTIES for using an unregistered vehicle — Section 2(10): "
        "First offense: fine not less than LKR 2,500 and not exceeding LKR 5,000. "
        "Second offense: fine not less than LKR 5,000 and not exceeding LKR 10,000. "
        "Third or subsequent offense: fine not less than LKR 10,000 and not exceeding LKR 15,000. "
        "No person under the age of 18 years shall be registered as the owner of a motor vehicle "
        "(Section 3(4)); a parent or guardian must be registered as owner on the minor's behalf. "
        "The Commissioner-General may refuse to register a vehicle if it is mechanically defective, "
        "fails safety standards, has a tampered chassis number, has a false identity, was imported "
        "with forged documents, or was modified without prior written approval — Section 3(2). "
        "Submitting a forged registration application: fine LKR 10,000-15,000 — Section 3(5). "
        "Fraudulently using, imitating, altering, mutilating, or destroying a Certificate of "
        "Registration: first offense LKR 15,000-25,000; second or subsequent offense "
        "LKR 30,000-50,000 or imprisonment up to 3 months or both — Section 18B. "
        "The Revenue License (annual road tax) must be renewed each year after passing a vehicle "
        "fitness inspection. A vehicle without a revenue license for two consecutive years "
        "without a Certificate of Non-user may have its registration cancelled — Section 18(3). "
        "Failure to inform the Commissioner-General of any change affecting the accuracy of the "
        "register: fine LKR 10,000-20,000 — Section 10(4). "
        "Citizens can renew Revenue Licenses and check registration status at the DMT online portal."
    ),
    # ------------------------------------------------------------------ #
    #  ILLEGAL VEHICLE MODIFICATIONS (Motor Traffic Act Section 2A)       #
    # ------------------------------------------------------------------ #
    "modification": (
        "Under Section 2A of the Motor Traffic Act (inserted by Act No. 8 of 2009), no person "
        "shall knowingly use a motor vehicle that has been manufactured, assembled, fabricated, "
        "innovated, adapted, or modified illegally, or otherwise than in conformity with the "
        "prototype approved by the Commissioner-General of Motor Traffic. "
        "This offense covers vehicles that: were assembled with non-branded or unauthorised parts; "
        "are mechanically defective; fail prescribed safety standards; are stolen; have a false "
        "identity; have a tampered chassis number; or were modified in any manner without the prior "
        "written approval of the Commissioner-General. "
        "PENALTIES — Section 2A(2): "
        "First offense: fine not less than LKR 50,000 and not exceeding LKR 100,000, OR "
        "imprisonment of one month, OR both such fine and imprisonment. "
        "Second offense: fine not less than LKR 100,000 and not exceeding LKR 200,000, OR "
        "imprisonment of two months, OR both. "
        "Third or subsequent offense: fine not less than LKR 200,000 and not exceeding "
        "LKR 300,000, OR imprisonment of six months, OR both — AND confiscation of the vehicle. "
        "The Commissioner-General may also cancel the registration of any such vehicle under "
        "Section 18(2). "
        "Before purchasing a used vehicle, a buyer should verify at the DMT that the chassis "
        "number, engine number, and CR Book particulars are consistent and that no modifications "
        "were made without approval, because a buyer who unknowingly uses a tampered vehicle can "
        "still be charged. A traffic attorney can advise on the 'knowingly' element of the "
        "offense if the buyer was genuinely unaware of the tampering at the time of purchase."
    ),
    # ------------------------------------------------------------------ #
    #  VEHICLE OWNERSHIP TRANSFER (Motor Traffic Act Section 12)          #
    # ------------------------------------------------------------------ #
    "transfer": (
        "When a motor vehicle is sold or otherwise changes hands in Sri Lanka, the ownership "
        "transfer must be completed under Section 12 of the Motor Traffic Act. "
        "PROCEDURE: The registered owner (seller) must, within 14 days of the change of possession: "
        "(a) send the completed Form A directly to the Commissioner-General by registered post or "
        "personal delivery; and (b) deliver to the new owner the completed Forms B, B1, C and C1, "
        "the Certificate of Registration (CR Book), and the Revenue License. The seller retains "
        "Form A1 as personal proof of the transfer — Section 12(2). "
        "The new owner must apply to the DMT to be registered as the new owner within 14 days, "
        "after which the vehicle must not be used until the application is made. "
        "PENALTIES for failure to comply — Section 12(3): "
        "Seller fails to notify the Commissioner-General within 14 days: fine LKR 3,000-6,000. "
        "New owner fails to apply for registration within 14 days: LKR 100 per day for each day "
        "from day 15 up to day 44 (i.e., up to LKR 3,000 during this period). "
        "New owner fails to register after 44 days: fine LKR 5,000-10,000. "
        "Submission of any forged document or forged signature: fine LKR 10,000-15,000. "
        "A police officer may detain a recently transferred vehicle for ownership verification "
        "and must release it on confirmation of registration by the DMT — Section 12(3)(e). "
        "Until the transfer is complete, the registered owner (seller) remains legally liable "
        "for any traffic offenses or accidents involving the vehicle, as the registered owner "
        "is deemed to be the owner for purposes of this Act — Section 16. "
        "Transfer of a motor coach requires the new owner to hold the required certificate of "
        "eligibility or permit under Part IV of the Act — Section 4."
    ),
    # ------------------------------------------------------------------ #
    #  WRITTEN-OFF VEHICLES & CANCELLED REGISTRATION (Section 18)         #
    # ------------------------------------------------------------------ #
    "written_off": (
        "Under Section 18 of the Motor Traffic Act, if a registered vehicle is permanently "
        "removed from Sri Lanka, destroyed, dismantled, or rendered permanently unserviceable, "
        "the registered owner must report this to the Commissioner-General within 14 days and "
        "surrender the Certificate of Registration. The registration will then be cancelled. "
        "The Commissioner-General may cancel registration on his own motion — Section 18(2) — if "
        "the vehicle: was illegally manufactured or modified; has a tampered chassis number or "
        "false identity; is mechanically defective; is stolen; fails safety standards; or if "
        "registration was obtained using false or forged documents. "
        "Under Section 18(3), if a vehicle has not received a Revenue License for two consecutive "
        "years without a valid Certificate of Non-user, the Commissioner-General will order the "
        "owner to produce a valid license within one month; failure results in cancellation. "
        "A vehicle is declared written-off under Section 18(9) when: it has been damaged by "
        "collision, fire, flood, or accident; AND the cost of repair plus salvage value exceeds "
        "its fair market value before the damage. An insurer that pays a total-loss claim, or an "
        "owner who sells the vehicle to a motor wrecker, is deemed to have made this declaration. "
        "The DMT maintains a public register of written-off vehicles under Section 18(8) which "
        "is available for public inspection during office hours — buyers should check this register "
        "before purchasing any used vehicle to avoid unknowingly buying a written-off vehicle. "
        "PENALTY for contravening Section 18: first offense LKR 10,000-20,000; second or "
        "subsequent offense LKR 20,000-30,000 — Section 18(14). "
        "After cancellation, the owner must cease using the vehicle and return the number plates "
        "to the Commissioner-General within seven days — Section 18(7). "
        "A traffic attorney can assist with re-registration applications or challenge an incorrect "
        "cancellation by the Commissioner-General."
    ),
}

_GREETING_WORDS = {
    'hi', 'hello', 'hey', 'hiya', 'greetings',
    'good morning', 'good afternoon', 'good evening',
    'howdy', 'sup', 'how are you', 'what can you do', 'help me',
}


# Keywords that indicate a question is within scope (traffic / legal domain)
_LEGAL_TERMS = {
    # fines & penalties
    'fine', 'fines', 'penalty', 'penalt', 'lkr', 'rupee', 'pay', 'afford', 'instalment',
    # traffic & driving
    'traffic', 'driving', 'driver', 'drive', 'road', 'highway', 'motor', 'vehicle',
    # law & court
    'law', 'legal', 'court', 'magistrate', 'judge', 'trial', 'hearing', 'verdict',
    'charge', 'offense', 'offence', 'violation', 'ticket', 'summons', 'case',
    # police & enforcement
    'police', 'officer', 'checkpoint', 'arrest', 'warrant', 'bench warrant', 'detain',
    'remand', 'custody', 'bail', 'surety',
    'jail', 'prison', 'imprison', 'criminal', 'pulled over', 'stop by police', 'stop me',
    # license
    'license', 'licence', 'suspend', 'revoke', 'dmt', 'driving ban', 'unlicensed',
    # speeding
    'speed', 'speeding', 'overspeed', 'speed limit', 'km/h', 'kmph', 'kph', 'too fast',
    # DUI
    'drunk', 'alcohol', 'dui', 'dwi', 'breathalyser', 'breathalyzer', 'bac', 'blood alcohol',
    # accident, injury & fatal incidents
    'accident', 'crash', 'collision', 'hit and run', 'fled', 'left the scene',
    'fatal', 'fatality', 'killed', 'death', 'causing death', 'injury', 'injured', 'hurt',
    'damage', 'property damage', 'vehicle damage',
    # parking & impound
    'park', 'parking', 'tow', 'towed', 'clamp', 'clamped', 'impound',
    # seatbelt & safety
    'seatbelt', 'seat belt', 'belt', 'buckle', 'helmet',
    # mobile phone
    'mobile', 'phone', 'cell', 'texting', 'hands free',
    # reckless, overtaking & injury incidents
    'reckless', 'dangerous driving', 'overtake', 'overtaking', 'weaving', 'wrong way',
    'hit a person', 'hit someone', 'hit police', 'ran over', 'run over', 'knocked down',
    'assault', 'struck', 'injure',
    # traffic signals
    'red light', 'traffic light', 'signal', 'stop sign', 'amber',
    # pedestrian
    'pedestrian', 'zebra crossing', 'crosswalk', 'crossing',
    # registration & insurance
    'registration', 'cr book', 'revenue license', 'road tax', 'unregistered',
    'number plate', 'licence plate', 'license plate', 'plate number', 'number plates',
    'insurance', 'uninsured', 'third party', 'policy',
    # vehicle modification / tampering
    'modif', 'tamper', 'chassis', 'fabricat', 'assembled', 'altered vehicle',
    'illegal modification', 'false identity', 'tampered chassis',
    # ownership transfer
    'transfer', 'sell vehicle', 'buy vehicle', 'change of possession', 'new owner',
    'form a', 'form b', 'form c', 'ownership change',
    # written-off vehicles
    'written off', 'write off', 'written-off', 'cancel registration', 'cancelled registration',
    'total loss', 'motor wrecker', 'destroyed vehicle', 'scrap', 'unroadworthy',
    # commercial
    'bus', 'lorry', 'truck', 'commercial', 'overload', 'cargo',
    # minor / underage
    'minor', 'underage', 'under 18', 'juvenile',
    # legal process
    'appeal', 'contest', 'dispute', 'challenge', 'rights', 'right',
    'lawyer', 'attorney', 'basl', 'evidence', 'document', 'proof',
    'defend', 'defense', 'innocent', 'guilty', 'plead', 'plea',
    'reduce', 'object',
}

def _is_off_topic(question: str) -> bool:
    """Return True if the question has no legal / traffic-related content.

    In-scope triggers (returns False = NOT off-topic):
    1. Any term from _LEGAL_TERMS appears in the question.
    2. The question references a Motor Traffic Act section number
       (e.g. "section 2a", "section 12", "section 18").
    3. The question explicitly mentions the Motor Traffic Act.
    4. The question describes a personal vehicle/license situation
       (e.g. "my car was towed", "i got a ticket", "sold my vehicle").
    """
    q = question.lower()

    # Fast path: keyword match
    if any(term in q for term in _LEGAL_TERMS):
        return False

    # Motor Traffic Act section reference: "section 2", "section 2a", "section 12(3)", etc.
    if 'section' in q and any(ch.isdigit() for ch in q):
        return False

    # Explicit Act mention
    if 'motor traffic act' in q or 'motor traffic' in q:
        return False

    # Personal vehicle / legal situation without a legal keyword
    _personal_phrases = (
        'my car', 'my vehicle', 'my license', 'my licence', 'my fine',
        'my bike', 'my motorcycle', 'i was stopped', 'i was arrested',
        'i received a', 'i got a ticket', 'i got fined', 'sold my car',
        'sold my vehicle', 'bought a car', 'bought a vehicle',
        'my registration', 'my cr book', 'my insurance',
        'i was pulled over', 'they pulled me over', 'police pulled me over',
        'police stopped me', 'i was caught', 'i was caught by police',
        'i hit', 'i ran over', 'i knocked', 'i caused', 'i was involved in',
        'i was charged', 'i was fined', 'i had an accident',
    )
    if any(phrase in q for phrase in _personal_phrases):
        return False

    return True


def _select_knowledge(question: str) -> str:
    """Keyword-based routing: returns the most relevant knowledge passage for the question.

    Priority order:
    0. Motor Traffic Act section-number shortcuts — most precise, always correct.
    1. Fine amounts — checked early because "fine for X" contains both 'fine' and topic X.
       Exception: speed limit queries without 'fine'/'penalty' go to speeding, not fine.
    … remaining topics in specificity order.
    """
    q = question.lower()

    # 0. MOTOR TRAFFIC ACT SECTION SHORTCUTS — direct routing by section number
    if 'section 2a' in q or 'section 2 a' in q or ('section' in q and '2a' in q):
        return LEGAL_KNOWLEDGE['modification']
    if ('section 12' in q or 'section12' in q) and not 'section 12(' in q.replace(' ', ''):
        # Section 12 = ownership transfer
        return LEGAL_KNOWLEDGE['transfer']
    if 'section 18b' in q or 'section 18 b' in q:
        return LEGAL_KNOWLEDGE['written_off']
    if 'section 18' in q and not 'section 18b' in q:
        return LEGAL_KNOWLEDGE['written_off']
    if ('section 2' in q or 'section2' in q) and any(k in q for k in ['register', 'unregister', 'possess']):
        return LEGAL_KNOWLEDGE['registration']
    if 'section 3' in q and any(k in q for k in ['register', 'reject', 'comply', 'require']):
        return LEGAL_KNOWLEDGE['registration']

    # 1. SPEED LIMIT — pre-check before fine, because "how much is the speed limit?"
    #    contains 'how much' but the intent is speeding law, not fine amounts.
    if 'speed limit' in q and not any(k in q for k in ['fine', 'penalty', 'pay', 'lkr']):
        return LEGAL_KNOWLEDGE['speeding']

    # 2. FINE AMOUNTS — broad match: "fine for X" routes here regardless of X
    if any(k in q for k in ['fine', 'fines', 'fine amount', 'how many fine', 'how much fine',
                             'how much do i pay', 'how much should i pay', 'how much penalty',
                             'penalty', 'lkr', 'pay fine', 'pay the fine',
                             'afford', 'instalment', 'installment', 'reduce fine']):
        return LEGAL_KNOWLEDGE['fine']

    # 3. HIT AND RUN — check before general accident (more specific)
    if any(k in q for k in ['hit and run', 'hit & run', 'left the scene', 'leave the scene',
                             'fled the scene', 'drove away', 'run away after', 'did not stop after']):
        return LEGAL_KNOWLEDGE['hit_and_run']

    # 4. TRAFFIC ACCIDENT — includes rear-end, fatal crashes, property damage
    if any(k in q for k in ['accident', 'crash', 'collision', 'report accident', 'b report',
                             'injured in', 'injury in', 'accident report', 'hit another car',
                             'vehicle accident', 'car accident', 'road accident',
                             'rear-end', 'rear end', 'bumped into', 'fender bender', 'minor crash',
                             'fatal accident', 'fatal crash', 'fatal road', 'road fatality',
                             'property damage', 'vehicle damage', 'damage to car', 'car damage',
                             'someone was hurt', 'someone got hurt', 'someone injured',
                             'damage to vehicle', 'repair cost after accident']):
        return LEGAL_KNOWLEDGE['accident']

    # 5. DUI — before license (DUI implies license suspension too)
    if any(k in q for k in ['dui', 'drunk', 'alcohol', 'breathalyser', 'breathalyzer',
                             'drink drive', 'drink and drive', 'blood alcohol', 'bac',
                             'drug driving', 'drugs and drive', 'intoxicat']):
        return LEGAL_KNOWLEDGE['dui']

    # 5. SPEEDING
    if any(k in q for k in ['speed', 'speeding', 'overspeed', 'speed limit',
                             'how fast', 'over the limit', 'radar', 'speed camera',
                             'km/h', 'kmph', 'kph', 'too fast', 'driving fast',
                             'going fast', 'speed of', 'over speed', 'above the limit',
                             'maximum speed', 'minimum speed', 'speed restriction']):
        return LEGAL_KNOWLEDGE['speeding']

    # 6. RECKLESS / DANGEROUS DRIVING — hitting a person/officer, fatal incidents
    if any(k in q for k in ['reckless', 'dangerous driving', 'road rage', 'aggressive driving',
                             'weaving', 'wrong way', 'wrong side of road', 'racing on road',
                             'hit a police', 'hit police', 'hit an officer', 'hit a person',
                             'hit someone', 'struck a person', 'struck someone', 'knocked down',
                             'knock down', 'ran over', 'run over', 'mowed down',
                             'assault police', 'assault officer', 'injure a police',
                             'killed someone', 'killed a person', 'killed a pedestrian',
                             'caused death', 'causing death', 'caused someone to die',
                             'someone died', 'person died', 'someone was killed',
                             'hit a pedestrian', 'death by driving', 'causing grievous hurt',
                             'grievous injury', 'grievous hurt', 'death while driving']):
        return LEGAL_KNOWLEDGE['reckless']

    # 7. UNSAFE OVERTAKING
    if any(k in q for k in ['overtake', 'overtaking', 'overtak', 'pass another vehicle',
                             'passing on', 'white centre line', 'center line', 'solid line',
                             'double line']):
        return LEGAL_KNOWLEDGE['overtake']

    # 8. TRAFFIC SIGNALS & RED LIGHTS
    if any(k in q for k in ['red light', 'traffic light', 'traffic signal', 'signal violation',
                             'jump light', 'ran red', 'run red', 'stop sign', 'yield sign',
                             'amber light', 'green light camera', 'signal camera']):
        return LEGAL_KNOWLEDGE['traffic_signals']

    # 9. PARKING
    if any(k in q for k in ['park', 'parking', 'no parking', 'yellow line', 'double yellow',
                             'bus stop parking', 'blocking entrance', 'illegal park',
                             'parking ticket', 'parking fine', 'parking meter']):
        return LEGAL_KNOWLEDGE['parking']

    # 10. VEHICLE IMPOUNDMENT / TOWING
    if any(k in q for k in ['impound', 'tow', 'towed', 'clamp', 'clamped',
                             'get my car back', 'retrieve my car', 'car taken by police',
                             'vehicle taken', 'car seized', 'seized vehicle']):
        return LEGAL_KNOWLEDGE['impound']

    # 11. MOBILE PHONE WHILE DRIVING
    if any(k in q for k in ['mobile', 'phone', 'cell phone', 'texting while', 'text while',
                             'hands free', 'bluetooth', 'device while driving',
                             'call while driving', 'phone while driving']):
        return LEGAL_KNOWLEDGE['mobile']

    # 12. SEATBELT
    if any(k in q for k in ['seatbelt', 'seat belt', 'wear belt', 'buckle', 'child seat',
                             'safety seat', 'not wearing belt', 'without seatbelt']):
        return LEGAL_KNOWLEDGE['seatbelt']

    # 12b. HELMET / MOTORCYCLE PROTECTIVE HEADGEAR
    if any(k in q for k in ['helmet', 'no helmet', 'without helmet', 'not wearing helmet',
                             'headgear', 'chin strap', 'motorcycle helmet', 'motorbike helmet',
                             'pillion helmet', 'crash helmet', 'protective gear', 'riding helmet',
                             'safety helmet', 'approved helmet']):
        return LEGAL_KNOWLEDGE['helmet']

    # 13. DRIVING LICENSE
    if any(k in q for k in ['license', 'licence', 'suspend', 'revoke', 'dmt',
                             'driving ban', 'without license', 'no license', 'unlicensed',
                             'restricted license', 'reinstate', 'license renewal']):
        return LEGAL_KNOWLEDGE['license']

    # 14. INSURANCE
    if any(k in q for k in ['insurance', 'uninsured', 'no insurance', 'third party',
                             'insurance policy', 'insure my car', 'insurance expired',
                             'insurance certificate', 'mibsl']):
        return LEGAL_KNOWLEDGE['insurance']

    # 15. ILLEGAL VEHICLE MODIFICATION / TAMPERING (Section 2A)
    if any(k in q for k in ['modif', 'tamper', 'chassis number', 'fabricat', 'false identity',
                             'illegal modification', 'tampered chassis', 'altered vehicle',
                             'assembled illegally', 'stolen vehicle', 'mechanically defective',
                             'vehicle confiscat', 'section 2a']):
        return LEGAL_KNOWLEDGE['modification']

    # 16. VEHICLE OWNERSHIP TRANSFER (Section 12)
    if any(k in q for k in ['transfer', 'sell my vehicle', 'buy a vehicle', 'sold my car',
                             'change of possession', 'new owner registration', 'form a',
                             'form b', 'form c', 'transfer ownership', 'transfer vehicle',
                             'ownership transfer', 'change vehicle owner', 'section 12']):
        return LEGAL_KNOWLEDGE['transfer']

    # 17. WRITTEN-OFF / CANCELLED REGISTRATION (Section 18)
    if any(k in q for k in ['written off', 'write off', 'written-off', 'cancel registration',
                             'cancelled registration', 'total loss vehicle', 'motor wrecker',
                             'destroyed vehicle', 'scrap vehicle', 'unroadworthy vehicle',
                             'registration cancelled', 'section 18', 'deregistr']):
        return LEGAL_KNOWLEDGE['written_off']

    # 18. VEHICLE REGISTRATION & REVENUE LICENSE
    if any(k in q for k in ['register', 'registration', 'cr book', 'revenue license',
                             'road tax', 'unregistered vehicle', 'fitness test',
                             'roadworthy', 'dmt portal', 'renewal vehicle',
                             'vehicle ownership', 'commissioner general']):
        return LEGAL_KNOWLEDGE['registration']

    # 19. COMMERCIAL / HEAVY VEHICLES
    if any(k in q for k in ['bus driver', 'lorry', 'truck driver', 'three wheel', 'three-wheel',
                             'tuk tuk', 'tuk-tuk', 'commercial vehicle', 'goods vehicle',
                             'heavy vehicle', 'overload', 'cargo', 'hire permit',
                             'passenger vehicle', 'bus license']):
        return LEGAL_KNOWLEDGE['commercial']

    # 20. PEDESTRIAN LAWS
    if any(k in q for k in ['pedestrian', 'zebra crossing', 'crosswalk', 'pedestrian crossing',
                             'school zone', 'give way to pedestrian', 'yield to pedestrian',
                             'crossing guard', 'traffic warden', 'walking across']):
        return LEGAL_KNOWLEDGE['pedestrian']

    # 21. UNDERAGE / MINOR DRIVING
    if any(k in q for k in ['minor', 'underage', 'under age', 'under 18', 'juvenile',
                             'teenager driving', 'child driving', 'age to drive',
                             'young driver', 'minimum age']):
        return LEGAL_KNOWLEDGE['minor']

    # 22. BAIL / DETENTION / IMPRISONMENT
    if any(k in q for k in ['bail', 'arrested', 'arrest', 'remand', 'detention', 'custody',
                             'produced before court', 'held at police', 'surety',
                             'police station held', 'released from custody',
                             'jail', 'prison', 'go to jail', 'will i go to jail',
                             'sent to jail', 'go to prison', 'sent to prison',
                             'locked up', 'imprisoned', 'will i be jailed',
                             'will i be imprisoned', 'can i be jailed', 'jail time',
                             'prison time', 'behind bars', 'criminal charge',
                             'facing charges', 'charged by police', 'face imprisonment']):
        return LEGAL_KNOWLEDGE['bail']

    # 23. BENCH WARRANT
    if any(k in q for k in ['warrant', 'bench warrant', 'failed to appear', 'missed court date',
                             'did not attend court', 'recall warrant', 'arrest warrant',
                             'wanted by police', 'summons ignored']):
        return LEGAL_KNOWLEDGE['warrant']

    # 24. APPEAL & CONTESTING A FINE / TICKET
    if any(k in q for k in ['appeal', 'contest', 'fight the fine', 'dispute', 'object to',
                             'challenge the fine', 'not pay', 'refuse to pay', 'grounds for',
                             '14 days', 'appeal letter',
                             'got a ticket', 'received a ticket', 'traffic ticket',
                             'issued a ticket', 'i got notice', 'got a notice',
                             'what to do with ticket', 'what to do after ticket']):
        return LEGAL_KNOWLEDGE['appeal']

    # 25. CITIZEN RIGHTS — at checkpoints, police stops, searches
    if any(k in q for k in ['right', 'rights', 'can police', 'allowed to', 'power of police',
                             'police stop me', 'checkpoint rights', 'officer ask',
                             'refuse to sign', 'sign document', 'remain silent',
                             'checkpoint', 'pulled over', 'pulled me over',
                             'stopped by police', 'police caught me', 'police catch me',
                             'stop and search', 'police search', 'police searched',
                             'what can police do', 'do i have to', 'must i comply',
                             'can i refuse', 'police power', 'officer power']):
        return LEGAL_KNOWLEDGE['rights']

    # 26. DOCUMENTS & EVIDENCE
    if any(k in q for k in ['document', 'paper', 'evidence', 'proof', 'bring to court',
                             'need for court', 'what to bring', 'prepare for court',
                             'dashcam', 'cctv', 'witness statement', 'gps data']):
        return LEGAL_KNOWLEDGE['documents']

    # 27. COURT PROCEDURE
    if any(k in q for k in ['court', 'magistrate', 'hearing', 'judge', 'trial', 'what happen',
                             'court date', 'plead guilty', 'plead not guilty', 'plea',
                             'verdict', 'sentence', 'high court', 'your honour']):
        return LEGAL_KNOWLEDGE['court']

    # 28. LAWYER / LEGAL REPRESENTATION
    if any(k in q for k in ['lawyer', 'attorney', 'legal help', 'hire a lawyer',
                             'need a lawyer', 'should i get a lawyer', 'basl',
                             'bar association', 'legal representation', 'legal aid',
                             'legal advice', 'legal fees']):
        return LEGAL_KNOWLEDGE['lawyer']

    # 29. SELF-PROTECTION STEPS
    if any(k in q for k in ['protect', 'defend', 'defense', 'innocent', 'not guilty',
                             'what should i do', 'how can i', 'steps to take',
                             'what to do after', 'protect myself', 'safeguard']):
        return LEGAL_KNOWLEDGE['protect']

    # 30. GENERAL FALLBACK
    return LEGAL_KNOWLEDGE['general']


# Human-readable label for each knowledge topic — used to enrich the Flan-T5 prompt.
_TOPIC_LABELS: dict = {
    'fine':           'Traffic Fine Amounts — Motor Traffic Act',
    'appeal':         'Appealing a Traffic Fine — Motor Traffic Act',
    'speeding':       'Speeding Offenses — Motor Traffic Act',
    'rights':         'Citizen Rights During a Police Stop',
    'documents':      'Documents and Evidence for Court',
    'court':          'Magistrate Court Procedure',
    'lawyer':         'Legal Representation and Traffic Attorneys',
    'license':        'Driving License and DMT — Motor Traffic Act',
    'dui':            'DUI / Drunk Driving — Motor Traffic Act',
    'insurance':      'Motor Vehicle Insurance — Motor Traffic Act',
    'protect':        'Self-Protection Steps After a Traffic Fine',
    'general':        'Sri Lankan Traffic Law — Motor Traffic Act No. 14 of 1951',
    'accident':       'Traffic Accident Reporting — Motor Traffic Act',
    'hit_and_run':    'Hit and Run Offenses — Motor Traffic Act & Penal Code',
    'parking':        'Parking Violations — Motor Traffic Act',
    'seatbelt':       'Seatbelt Law — Motor Traffic Act',
    'helmet':         'Motorcycle Helmet Law — Motor Traffic Act',
    'mobile':         'Mobile Phone Use While Driving — Motor Traffic Act',
    'reckless':       'Reckless / Dangerous Driving — Motor Traffic Act',
    'impound':        'Vehicle Impoundment and Towing',
    'traffic_signals':'Traffic Signal Violations — Motor Traffic Act',
    'bail':           'Bail Procedure for Traffic Offenses',
    'minor':          'Underage Driving — Motor Traffic Act',
    'commercial':     'Commercial Vehicle Regulations — Motor Traffic Act',
    'warrant':        'Bench Warrants in Traffic Cases',
    'overtake':       'Overtaking Violations — Motor Traffic Act',
    'pedestrian':     'Pedestrian Laws — Motor Traffic Act',
    'registration':   'Vehicle Registration — Motor Traffic Act Sections 2, 3, 10, 17, 18B',
    'modification':   'Illegal Vehicle Modifications — Motor Traffic Act Section 2A',
    'transfer':       'Vehicle Ownership Transfer — Motor Traffic Act Section 12',
    'written_off':    'Written-Off Vehicles / Cancelled Registration — Motor Traffic Act Section 18',
}


def _get_topic_key(question: str) -> str:
    """Return the LEGAL_KNOWLEDGE key that _select_knowledge would choose,
    without duplicating all routing logic — we identify the key by comparing
    the returned passage object identity."""
    passage = _select_knowledge(question)
    for key, val in LEGAL_KNOWLEDGE.items():
        if val is passage:
            return key
    return 'general'


def _rag_legal_response(question: str, case_context: str = '', role: str = 'user') -> str:
    """
    RAG (Retrieval-Augmented Generation) legal assistant.

    Pipeline:
    1. Greeting short-circuit — fast path, no model call.
    2. Off-topic rejection — rejects questions unrelated to Sri Lankan traffic law.
    3. Knowledge retrieval — _select_knowledge picks the best passage from
       LEGAL_KNOWLEDGE (30 topics grounded in the Motor Traffic Act).
    4. Role-aware prompt — lawyers get a technical prompt requesting section numbers
       and penalties; citizens get a plain-language prompt.
    5. Flan-T5 inference — reads passage + question and generates an answer.
    6. Fallback — returns the most relevant sentences from the passage directly.
    """
    q = question.lower().strip()

    # ── 1. Greeting short-circuit ─────────────────────────────────────────────
    is_greeting = len(q) < 40 and any(
        q == g or q.startswith(g + ' ') or q.startswith(g + ',')
        for g in _GREETING_WORDS
    )
    if is_greeting:
        return (
            "Hello! I am your AI Legal Assistant for Sri Lankan traffic law matters. "
            "I can help you with: fine amounts and penalties, how to appeal a traffic fine, "
            "your legal rights when stopped by police, court procedures, DUI defense, "
            "license suspension, vehicle registration, ownership transfer, illegal modifications, "
            "written-off vehicles, parking, seatbelt, mobile phone, and when to hire a lawyer. "
            "Please describe your situation or ask a specific question."
        )

    # ── 2. Off-topic rejection ────────────────────────────────────────────────
    if _is_off_topic(question):
        return (
            "I am a traffic law AI assistant and only answer questions about Sri Lankan "
            "traffic law and the Motor Traffic Act. "
            "Please ask a question related to your traffic case, fine, license, vehicle "
            "registration, or any other road traffic matter."
        )

    # ── 3. Knowledge retrieval ────────────────────────────────────────────────
    knowledge = _select_knowledge(question)
    topic_key = _get_topic_key(question)
    topic_label = _TOPIC_LABELS.get(topic_key, 'Sri Lankan Traffic Law')

    # ── 4. Build role-aware RAG prompt ────────────────────────────────────────
    case_section = ""
    if case_context and case_context.strip():
        case_section = f"\nCase details: {case_context.strip()[:250]}\n"

    if role == 'lawyer':
        # Technical prompt: request section citations and exact penalty figures
        instruction = (
            f"You are a legal AI assistant. Read the following information about "
            f"{topic_label} and answer the lawyer's question with precise legal language. "
            f"Include exact section numbers, penalty amounts in LKR, and procedural steps "
            f"where available."
        )
        answer_prefix = "Legal answer:"
    else:
        # Plain-language prompt for citizens
        instruction = (
            f"You are a helpful legal assistant. Read the following information about "
            f"{topic_label} and answer the citizen's question clearly and simply. "
            f"Focus on what they need to know and what action they should take."
        )
        answer_prefix = "Answer:"

    prompt = (
        f"{instruction}\n\n"
        f"Information: {knowledge}{case_section}\n"
        f"Question: {question}\n\n"
        f"{answer_prefix}"
    )

    # ── 5. Flan-T5 inference ──────────────────────────────────────────────────
    if AI_AVAILABLE:
        try:
            response = _generate(prompt, max_new_tokens=280)
            # Accept if non-empty, at least 20 chars, and not a verbatim echo
            if (response
                    and len(response.strip()) > 20
                    and response.strip().lower()[:80] not in q):
                return response.strip()
        except Exception as e:
            print(f"[WARNING] Flan-T5 inference failed for legal-assist: {e}")

    # 6. Fallback: return relevant sentences from the knowledge passage ────
    # Split on '. ' to keep sentence structure; filter trivial fragments.
    sentences = [
        s.strip() for s in knowledge.replace('\n', ' ').split('. ')
        if len(s.strip()) > 40
    ]
    if sentences:
        # Return up to 5 sentences — enough to give a useful answer from the
        # Act-grounded passages even without the model.
        return '. '.join(sentences[:5]) + '.'

    return (
        "Based on Sri Lankan traffic law (Motor Traffic Act No. 14 of 1951), "
        "you have the right to appeal within 14 days, gather evidence such as dashcam footage "
        "and witness statements, and seek legal representation from a BASL-registered attorney. "
        "Please consult a qualified traffic attorney for advice specific to your case."
    )


# Health check 
@app.route('/')
def index():
    return jsonify({
        'message': 'ATPMS AI server running',
        'ai_available': AI_AVAILABLE,
        'lstm_available': CLASSIFIER_AVAILABLE,
    }), 200


# TTS (gTTS) 
@app.route('/api/tts', methods=['POST'])
def text_to_speech():
    try:
        data = request.get_json()
        if not data or 'text' not in data or not data['text'].strip():
            return jsonify({'error': 'Text data not provided'}), 400
        
        text = data['text'].strip()
        lang = data.get('language', 'en')

        if lang == 'si':
            replacements = {
                "25000": "විසි පන් දහසක්", "25,000": "විසි පන් දහසක්",
                "3000": "තුන් දහසක්", "3,000": "තුන් දහසක්",
                "5000": "පන් දහසක්", "5,000": "පන් දහසක්",
                "10000": "දස දහසක්", "10,000": "දස දහසක්",
                "20000": "විසි දහසක්", "20,000": "විසි දහසක්",
                "30000": "තිස් දහසක්", "30,000": "තිස් දහසක්",
                "50000": "පනස් දහසක්", "50,000": "පනස් දහසක්",
                "1000": "දහසක්", "1,000": "දහසක්",
                "15000": "පහළොස් දහසක්", "15,000": "පහළොස් දහසක්",
                "2000": "දෙදහසක්", "2,000": "දෙදහසක්",
                "1500": "එක් දහස් පන්සියයක්", "1,500": "එක් දහස් පන්සියයක්",
                "14": "දාහතරක්",
            }
            for num_str in sorted(replacements.keys(), key=len, reverse=True):
                text = text.replace(num_str, replacements[num_str])

        tts = gTTS(text=text, lang=lang)
        audio_bytes = BytesIO()
        tts.write_to_fp(audio_bytes)
        return audio_bytes.getvalue(), 200, {'Content-Type': 'audio/mpeg'}
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ── Summarize (Flan-T5) ───────────────────────────────────────────────────────
@app.route('/api/summarize', methods=['POST'])
def summarize():
    if not AI_AVAILABLE:
        return jsonify({'error': 'AI model not available. Run: pip install torch transformers'}), 503
    try:
        data = request.get_json()
        if not data or 'text' not in data or not data['text'].strip():
            return jsonify({'error': 'text required'}), 400
        text = data['text'].strip()
        # Flan-T5 works best with the "summarize:" instruction prefix
        summary = _generate(
            f"summarize: {text[:1400]}",
            max_new_tokens=180,
        )
        return jsonify({'summary': summary}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ── Model Summarize (Flan-T5) — chat conversation summarization ───────────────
@app.route('/api/model-summarize', methods=['POST'])
def model_summarize():
    if not AI_AVAILABLE:
        return jsonify({'error': 'AI model not available. Run: pip install torch transformers'}), 503
    try:
        data = request.get_json()
        if not data or 'document_text' not in data or not data['document_text'].strip():
            return jsonify({'error': 'document_text required'}), 400
        text = data['document_text'].strip()[:1200]
        # Use a descriptive instruction prompt so Flan-T5 understands the task.
        # Generic "summarize:" works for news articles but not for chat dialogs.
        prompt = (
            f"Summarize the key points of this conversation between a citizen, "
            f"a lawyer, and an AI legal assistant about a traffic fine case:\n\n{text}"
        )
        summary = _generate(prompt, max_new_tokens=250)
        return jsonify({'summary': summary}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ── Generate Reply (Flan-T5) ──────────────────────────────────────────────────
@app.route('/api/generate-reply', methods=['POST'])
def generate_reply():
    if not AI_AVAILABLE:
        return jsonify({'error': 'AI model not available. Run: pip install torch transformers'}), 503
    try:
        data = request.get_json()
        if not data or 'context' not in data or not data['context'].strip():
            return jsonify({'error': 'context required'}), 400
        context = data['context'].strip()
        prompt = (
            f"Write a professional reply from a traffic law attorney to the following client message.\n\n"
            f"Client message: {context[:400]}\n\n"
            f"Attorney reply:"
        )
        reply = _generate(prompt, max_new_tokens=160)
        if not reply:
            reply = (
                "Thank you for the details of your case. I have reviewed the information and will "
                "prepare a comprehensive legal strategy. Please gather any dashcam footage or witness "
                "details, and we will discuss next steps."
            )
        return jsonify({'reply': reply}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ── POST /api/analyze-document — LSTM + Flan-T5 insights ─────────────────────
@app.route('/api/analyze-document', methods=['POST'])
def analyze_document():
    try:
        data = request.get_json()
        if not data or 'text' not in data or not str(data['text']).strip():
            return jsonify({'error': 'text field is required'}), 400

        text = str(data['text']).strip()
        title = str(data.get('title', 'Document')).strip()

        # Use trained LSTM classifier (with keyword fallback)
        category, confidence = _classify_document(text)

        result = {
            'title': title,
            'word_count': len(text.split()),
            'char_count': len(text),
            'classification': category,
            'confidence': confidence,
            'classifier': 'LSTM (trained model)' if CLASSIFIER_AVAILABLE else 'keyword heuristic',
            'insights': None,
            'recommendations': None,
        }

        if AI_AVAILABLE:
            snippet = text[:400]
            result['insights'] = _generate(
                f"Read this legal document and identify the two most important legal issues:\n\n"
                f"{snippet}\n\nKey legal issues:",
                max_new_tokens=120,
            ) or "Document reviewed. Consult an attorney for detailed legal insights."

            result['recommendations'] = _generate(
                f"Read this traffic case document and give one specific legal recommendation:\n\n"
                f"{snippet}\n\nLegal recommendation:",
                max_new_tokens=100,
            ) or "Consult a qualified traffic law attorney to review your specific circumstances."

        return jsonify(result), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ── POST /api/generate-document — Flan-T5 document generation ─────────────────
DOCUMENT_TEMPLATES = {
    'appeal_letter': (
        "Write a formal traffic fine appeal letter to the Sri Lankan Magistrate's Court.\n"
        "Case details: {context}\n\n"
        "Appeal letter:"
    ),
    'statement': (
        "Write a formal written witness statement for submission to a Sri Lankan traffic court.\n"
        "Incident details: {context}\n\n"
        "Statement:"
    ),
    'consent_form': (
        "Write a legal consent form authorising a lawyer to represent a client in a Sri Lankan traffic case.\n"
        "Client details: {context}\n\n"
        "Consent form:"
    ),
    'complaint': (
        "Write a formal complaint letter about a Sri Lankan traffic enforcement action.\n"
        "Complaint details: {context}\n\n"
        "Complaint letter:"
    ),
}


@app.route('/api/generate-document', methods=['POST'])
def generate_document():
    if not AI_AVAILABLE:
        return jsonify({'error': 'AI model not available. Run: pip install torch transformers'}), 503
    try:
        data = request.get_json()
        if not data or 'template_type' not in data or 'context' not in data:
            return jsonify({'error': 'template_type and context are required'}), 400

        template_type = str(data['template_type']).strip().lower()
        context = str(data['context']).strip()

        template = DOCUMENT_TEMPLATES.get(
            template_type,
            f"Write a professional {template_type} document for a Sri Lankan traffic law case.\n"
            f"Case details: {{context}}\n\nDocument:"
        )
        prompt = template.format(context=context[:350])
        doc_text = _generate(prompt, max_new_tokens=280)

        if not doc_text:
            doc_text = (
                "Dear Honourable Magistrate, I respectfully submit this appeal regarding the traffic "
                "fine issued against me. The circumstances described herein demonstrate grounds for "
                "reconsideration of this fine. I respectfully request the court to consider the "
                "evidence presented and provide a fair judgement. Respectfully submitted."
            )

        return jsonify({
            'document': doc_text,
            'template_type': template_type,
            'available_templates': list(DOCUMENT_TEMPLATES.keys()),
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ── POST /api/legal-assist — RAG: LSTM topic routing + Flan-T5 generation ─────
@app.route('/api/legal-assist', methods=['POST'])
def legal_assist():
    try:
        data = request.get_json()
        if not data or 'question' not in data or not str(data['question']).strip():
            return jsonify({'error': 'question field is required'}), 400

        question = str(data['question']).strip()
        case_context = str(data.get('case_context', '')).strip()
        user_role = str(data.get('role', 'user')).strip()

        response = _rag_legal_response(question, case_context, user_role)
        return jsonify({'response': response}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ── GET /api/health ────────────────────────────────────────────────────────────
@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({
        'status': 'ok',
        'features': {
            'tts': True,
            'summarize': AI_AVAILABLE,
            'reply': AI_AVAILABLE,
            'document_analysis': True,
            'document_generation': AI_AVAILABLE,
            'legal_assist': True,
            'flan_t5': AI_AVAILABLE,
            'lstm_classifier': CLASSIFIER_AVAILABLE,
        }
    }), 200


if __name__ == '__main__':
    print("ATPMS AI server starting on http://localhost:5000")
    app.run(debug=False, port=5000)
