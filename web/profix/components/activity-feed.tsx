import { Card } from "@/components/ui/card"
import { CheckCircle, AlertCircle, Upload, Edit } from "lucide-react"

const activities = [
  {
    id: 1,
    type: "verified",
    message: "INV-2024-001 verified",
    time: "5 minutes ago",
    icon: CheckCircle,
    color: "text-success",
    bgColor: "bg-success/10",
  },
  {
    id: 2,
    type: "upload",
    message: "New invoice uploaded",
    time: "12 minutes ago",
    icon: Upload,
    color: "text-primary",
    bgColor: "bg-primary/10",
  },
  {
    id: 3,
    type: "edit",
    message: "INV-2024-002 category updated",
    time: "1 hour ago",
    icon: Edit,
    color: "text-accent",
    bgColor: "bg-accent/10",
  },
  {
    id: 4,
    type: "alert",
    message: "Low confidence on INV-2024-004",
    time: "2 hours ago",
    icon: AlertCircle,
    color: "text-warning",
    bgColor: "bg-warning/10",
  },
  {
    id: 5,
    type: "verified",
    message: "INV-2024-003 verified",
    time: "3 hours ago",
    icon: CheckCircle,
    color: "text-success",
    bgColor: "bg-success/10",
  },
  {
    id: 6,
    type: "upload",
    message: "3 new invoices uploaded",
    time: "5 hours ago",
    icon: Upload,
    color: "text-primary",
    bgColor: "bg-primary/10",
  },
]

export function ActivityFeed() {
  return (
    <Card className="border-border/50 shadow-sm">
      <div className="p-6 border-b border-border/50">
        <h2 className="text-2xl font-bold text-foreground">Activity Feed</h2>
        <p className="text-sm text-muted-foreground mt-1">Recent system activity</p>
      </div>

      <div className="p-6 space-y-4">
        {activities.map((activity, index) => {
          const Icon = activity.icon
          const isLast = index === activities.length - 1
          return (
            <div
              key={activity.id}
              className="flex gap-4 animate-in fade-in slide-in-from-left-2"
              style={{ animationDelay: `${index * 50}ms` }}
            >
              <div className="relative">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-xl ${activity.bgColor} ${activity.color} shadow-sm`}
                >
                  <Icon className="h-5 w-5" strokeWidth={2} />
                </div>
                {!isLast && <div className="absolute left-5 top-10 h-full w-px bg-border" />}
              </div>
              <div className="flex-1 pt-1.5 pb-4">
                <p className="text-sm font-medium text-foreground leading-relaxed">{activity.message}</p>
                <p className="text-xs text-muted-foreground mt-1 font-mono">{activity.time}</p>
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}
