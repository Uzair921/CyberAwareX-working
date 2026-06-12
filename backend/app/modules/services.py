# app/modules/imports/service.py

class ImportService:
    SUPPORTED_FORMATS = ['.csv', '.xlsx', '.xls', '.pdf', '.doc', '.docx']
    
    async def process_upload(self, file, import_type: str):
        """
        import_type: organizations, departments, users
        """
        job_id = str(uuid.uuid4())
        
        # Save file
        file_path = f"uploads/{job_id}_{file.filename}"
        
        # Parse based on extension
        if file.filename.endswith('.csv'):
            data = await self.parse_csv(file)
        elif file.filename.endswith(('.xlsx', '.xls')):
            data = await self.parse_excel(file)
        elif file.filename.endswith('.pdf'):
            data = await self.parse_pdf(file)
        
        # Validate & map columns
        validated_data = await self.validate_rows(data, import_type)
        
        # Process in background
        background_tasks.add_task(self.process_import, job_id, validated_data, import_type)
        
        return {"job_id": job_id, "status": "processing"}
    
    async def parse_csv(self, file):
        """Parse CSV with automatic header detection"""
        content = await file.read()
        df = pd.read_csv(io.BytesIO(content))
        return df.to_dict('records')
    
    async def process_import(self, job_id, data, import_type):
        """Bulk insert with duplicate detection"""
        
        success_count = 0
        failed_rows = []
        
        for index, row in enumerate(data):
            try:
                if import_type == "users":
                    # Check for duplicates
                    existing = db.query(User).filter(
                        or_(
                            User.email == row.get('email'),
                            User.username == row.get('username'),
                            User.employee_id == row.get('employee_id')
                        )
                    ).first()
                    
                    if not existing:
                        user = User(**row)
                        db.add(user)
                        success_count += 1
                    else:
                        failed_rows.append({"row": index, "reason": "Duplicate email/username"})
                
                if success_count % 100 == 0:
                    db.commit()  # Commit in batches
                    
            except Exception as e:
                failed_rows.append({"row": index, "reason": str(e)})
        
        db.commit()
        
        # Update job status
        self.update_job(job_id, success_count, failed_rows)
