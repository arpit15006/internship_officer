"use client";

import { PageHeader } from "@/components/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CoordinatorFeedback } from "@/components/feedback/coordinator-feedback";
import { StudentFeedback } from "@/components/feedback/student-feedback";

export default function FeedbackPage() {
  return (
    <>
      <PageHeader
        title="Feedback"
        description="Email a Google Form link to department coordinators or to interning students to collect feedback."
      />
      <Tabs defaultValue="coordinator" className="mt-2">
        <TabsList>
          <TabsTrigger value="coordinator" className="cursor-pointer">Coordinator Feedback</TabsTrigger>
          <TabsTrigger value="student" className="cursor-pointer">Student Feedback</TabsTrigger>
        </TabsList>
        <TabsContent value="coordinator" className="mt-4">
          <CoordinatorFeedback />
        </TabsContent>
        <TabsContent value="student" className="mt-4">
          <StudentFeedback />
        </TabsContent>
      </Tabs>
    </>
  );
}
